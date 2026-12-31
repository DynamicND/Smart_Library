package vn.smartlibrary.circulation;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.accounts.Accounts;
import vn.smartlibrary.accounts.Accounts.User;

@Service
public class LibraryService {
    public record Book(String id, String title, String author, String isbn, String genre, String description, boolean active) {}
    public record Copy(String barcode, String bookId, String shelf, String condition, boolean borrowed, boolean retired) {}
    public record Reader(String id, String name, LocalDate expiry, boolean locked, boolean personalized) {}
    public record Loan(String id, String copy, String reader, LocalDate start, LocalDate due, LocalDate originalDue, LocalDate returned, boolean renewed, String returnCondition, String reason, Boolean late, java.time.OffsetDateTime returnedAt) {}
    public record Snapshot(List<Book> books, List<Copy> copies, List<Reader> readers, List<Loan> loans) {}
    public record BookInput(String title, String author, String isbn, String genre, String description) {}
    public record CopyInput(String barcode, String shelf) {}
    public record ReaderInput(String id, String name, LocalDate expiry, String password) {}
    public record BorrowInput(String reader, String barcode) {}
    public record ReturnInput(String barcode, String loanId, String condition, String reason) {
        public ReturnInput(String barcode, String loanId, String condition) { this(barcode,loanId,condition,null); }
    }
    public record Preference(Boolean enabled) {}
    public record CardLock(Boolean locked) {}

    private final JdbcTemplate jdbc;
    private final Accounts accounts;
    public LibraryService(JdbcTemplate jdbc, Accounts accounts) { this.jdbc = jdbc; this.accounts = accounts; }

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Snapshot snapshot(User user) {
        boolean staff = user.role().equals("staff");
        List<Book> books = jdbc.query("SELECT * FROM library_book ORDER BY title", (r, n) ->
                new Book(r.getString("id"), r.getString("title"), r.getString("author"),
                        java.util.Objects.toString(r.getString("isbn"), ""), r.getString("genre"),
                        r.getString("description"), r.getBoolean("active")));
        List<Copy> copies = jdbc.query("""
                SELECT c.*, EXISTS(SELECT 1 FROM library_loan l WHERE l.barcode=c.barcode AND l.returned IS NULL) AS borrowed
                FROM library_copy c ORDER BY c.barcode
                """, (r, n) -> new Copy(r.getString("barcode"), r.getString("book_id"), r.getString("shelf"),
                r.getString("condition"), r.getBoolean("borrowed"), r.getBoolean("retired")));
        List<Reader> readers = staff ? jdbc.query("SELECT * FROM library_reader ORDER BY name", this::readReader)
                : List.of(reader(user.readerId()));
        List<Loan> loans = staff ? jdbc.query("SELECT * FROM library_loan ORDER BY start_date DESC, id", this::readLoan)
                : jdbc.query("SELECT * FROM library_loan WHERE reader_id=? ORDER BY start_date DESC, id", this::readLoan, user.readerId());
        if (staff) return new Snapshot(books, copies, readers, loans);

        // Expose stock by title without exposing other readers' transaction records.
        var ownCopies = loans.stream().map(Loan::copy).collect(java.util.stream.Collectors.toSet());
        var ownBooks = copies.stream().filter(c -> ownCopies.contains(c.barcode())).map(Copy::bookId)
                .collect(java.util.stream.Collectors.toSet());
        var visibleBooks = books.stream().filter(b -> b.active() || ownBooks.contains(b.id())).toList();
        var activeBooks = books.stream().filter(Book::active).map(Book::id).collect(java.util.stream.Collectors.toSet());
        var visibleCopies = copies.stream()
                .filter(c -> (!c.retired() && activeBooks.contains(c.bookId())) || ownCopies.contains(c.barcode())).toList();
        return new Snapshot(visibleBooks, visibleCopies, readers, loans);
    }

    @Transactional
    public String saveBook(String id, BookInput input) {
        lock();
        String title = required(input.title(), 250), author = required(input.author(), 160);
        String genre = required(input.genre(), 80), description = required(input.description(), 8000);
        String isbn = input.isbn() == null || input.isbn().isBlank() ? null : required(input.isbn(), 30);
        String key = id == null ? makeId("B") : Accounts.identifier(id);
        if (isbn != null && count("SELECT COUNT(*) FROM library_book WHERE isbn=? AND id<>?", isbn, key) > 0)
            throw conflict("ISBN đã có trong danh mục.");
        if (id == null) jdbc.update("INSERT INTO library_book (id,title,author,isbn,genre,description) VALUES (?,?,?,?,?,?)",
                key, title, author, isbn, genre, description);
        else requireChanged(jdbc.update("UPDATE library_book SET title=?, author=?, isbn=?, genre=?, description=? WHERE id=?",
                title, author, isbn, genre, description, key), "Không tìm thấy đầu sách.");
        return key;
    }

    @Transactional
    public void retire(String id) {
        lock();
        if (count("""
                SELECT COUNT(*) FROM library_loan l JOIN library_copy c ON c.barcode=l.barcode
                WHERE c.book_id=? AND l.returned IS NULL
                """, id) > 0) throw conflict("Chưa thể ngừng lưu hành vì còn bản đang mượn.");
        requireChanged(jdbc.update("UPDATE library_book SET active=false WHERE id=?", id), "Không tìm thấy đầu sách.");
    }

    @Transactional
    public void addCopy(String bookId, CopyInput input) {
        lock();
        String code = Accounts.identifier(input.barcode());
        if (count("SELECT COUNT(*) FROM library_book WHERE id=? AND active", bookId) == 0)
            throw conflict("Đầu sách không đang lưu hành.");
        if (count("SELECT COUNT(*) FROM library_copy WHERE barcode=?", code) > 0)
            throw conflict("Mã vạch đã tồn tại.");
        jdbc.update("INSERT INTO library_copy (barcode, book_id, shelf) VALUES (?,?,?)", code, bookId, required(input.shelf(), 100));
    }

    @Transactional
    public String saveReader(String id, ReaderInput input) {
        lock();
        if (input.expiry() == null) throw invalid("Cần nhập ngày hết hạn.");
        String key = Accounts.identifier(id == null ? input.id() : id);
        String name = required(input.name(), 150);
        if (id == null) {
            if (count("SELECT COUNT(*) FROM library_account WHERE username=?", key) > 0) throw conflict("Mã thẻ đã tồn tại.");
            jdbc.update("INSERT INTO library_reader (id,name,expiry) VALUES (?,?,?)", key, name, input.expiry());
            accounts.createReaderAccount(key, input.password());
        } else requireChanged(jdbc.update("UPDATE library_reader SET name=?, expiry=? WHERE id=?", name, input.expiry(), key),
                "Không tìm thấy mã thẻ.");
        return key;
    }

    @Transactional
    public void setLock(String id, Boolean locked, User actor) {
        lock();
        if (locked == null) throw invalid("Cần chọn trạng thái thẻ.");
        requireChanged(jdbc.update("UPDATE library_reader SET locked=? WHERE id=?", locked, id), "Không tìm thấy mã thẻ.");
        audit(actor, locked ? "LOCK_CARD" : "UNLOCK_CARD", id);
    }

    @Transactional
    public void setPreference(User user, Boolean enabled) {
        if (user.readerId() == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chức năng dành cho độc giả.");
        if (enabled == null) throw invalid("Cần chọn trạng thái cá nhân hóa.");
        jdbc.queryForObject("SELECT id FROM community_guard WHERE id=1 FOR UPDATE",Integer.class);
        if (!enabled) {
            jdbc.update("UPDATE community_profile SET consent_at=NULL WHERE username=?",user.username());
            jdbc.update("DELETE FROM community_read WHERE username=?",user.username());
        }
        requireChanged(jdbc.update("UPDATE library_reader SET personalized=? WHERE id=?", enabled, user.readerId()), "Không tìm thấy mã thẻ.");
    }

    @Transactional
    public void borrow(BorrowInput input, User actor) {
        lock();
        String card = Accounts.identifier(input.reader()), code = Accounts.identifier(input.barcode());
        Reader reader = reader(card);
        LocalDate today = today(), due = today.plusDays(14);
        if (reader.locked()) throw conflict("Thẻ đã khóa. Bạn vẫn có thể nhận trả sách.");
        if (reader.expiry().isBefore(today)) throw conflict("Thẻ đã hết hạn. Bạn vẫn có thể nhận trả sách.");
        if (reader.expiry().isBefore(due)) throw conflict("Hạn thẻ ngắn hơn thời hạn mượn 14 ngày.");
        var copies = jdbc.queryForList("""
                SELECT c.book_id, c.condition, c.retired, b.active FROM library_copy c JOIN library_book b ON b.id=c.book_id WHERE c.barcode=?
                """, code);
        if (copies.isEmpty()) throw missing("Không tìm thấy mã vạch.");
        var copy = copies.getFirst();
        if (count("SELECT COUNT(*) FROM library_loan WHERE barcode=? AND returned IS NULL", code) > 0)
            throw conflict("Bản sách này đang được mượn.");
        if (Boolean.TRUE.equals(copy.get("retired")) || !Boolean.TRUE.equals(copy.get("active")) || !"Tốt".equals(copy.get("condition")))
            throw conflict("Bản sách hiện không thể cho mượn.");
        if (hasOverdue(card, today)) throw conflict("Độc giả có phiếu quá hạn.");
        if (count("SELECT COUNT(*) FROM library_loan WHERE reader_id=? AND returned IS NULL", card) >= 3)
            throw conflict("Độc giả đã đạt giới hạn 3 phiếu đang mở.");
        if (count("""
                SELECT COUNT(*) FROM library_loan l JOIN library_copy c ON c.barcode=l.barcode
                WHERE l.reader_id=? AND l.returned IS NULL AND c.book_id=?
                """, card, copy.get("book_id")) > 0) throw conflict("Độc giả đang giữ một bản của đầu sách này.");
        String key = makeId("PM");
        jdbc.update("INSERT INTO library_loan (id,barcode,reader_id,start_date,due,original_due) VALUES (?,?,?,?,?,?)",
                key, code, card, today, due, due);
        audit(actor, "BORROW", key);
    }

    @Transactional
    public void receive(ReturnInput input, User actor) {
        lock();
        String code = Accounts.identifier(input.barcode());
        if (input.condition() == null || !Set.of("Tốt", "Hỏng", "Mất").contains(input.condition()))
            throw invalid("Tình trạng bản không hợp lệ.");
        String id = Accounts.identifier(input.loanId());
        var loans = jdbc.query("SELECT * FROM library_loan WHERE barcode=? AND id=?", this::readLoan, code, id);
        if (loans.isEmpty()) throw conflict("Phiếu mượn không khớp với bản sách.");
        if (loans.getFirst().returned() != null) return;
        String reason = null;
        if (!"Tốt".equals(input.condition())) {
            if (input.reason() == null || input.reason().isBlank() || input.reason().strip().length()>500)
                throw invalid("Nhập lý do hỏng hoặc mất từ 1 đến 500 ký tự.");
            reason = input.reason().strip();
        }
        var now = java.time.OffsetDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        jdbc.update("""
                UPDATE library_loan SET returned=?,returned_at=?,return_condition=?,return_reason=?,late=? WHERE id=?
                """,now.toLocalDate(),now,input.condition(),reason,now.toLocalDate().isAfter(loans.getFirst().due()),id);
        invalidate(id);
        jdbc.update("UPDATE library_copy SET condition=? WHERE barcode=?", input.condition(), code);
        audit(actor, "RETURN", id);
    }

    @Transactional
    public void renew(String id, User actor) {
        lock();
        var loans = jdbc.query("SELECT * FROM library_loan WHERE id=?", this::readLoan, id);
        if (loans.isEmpty()) throw missing("Không tìm thấy phiếu.");
        Loan loan = loans.getFirst();
        if (loan.returned() != null) throw conflict("Phiếu đã đóng.");
        if (loan.renewed()) throw conflict("Phiếu đã được gia hạn một lần.");
        Reader reader = reader(loan.reader());
        LocalDate today = today(), due = loan.due().plusDays(7);
        if (reader.locked() || reader.expiry().isBefore(today)) throw conflict("Thẻ không còn hiệu lực.");
        if (hasOverdue(reader.id(), today)) throw conflict("Độc giả còn phiếu quá hạn.");
        if (due.isAfter(reader.expiry())) throw conflict("Hạn mới vượt quá hạn thẻ.");
        jdbc.update("UPDATE library_loan SET due=?, renewed=true WHERE id=?", due, id);
        invalidate(id);
        audit(actor, "RENEW", id);
    }

    private Reader reader(String id) {
        var rows = jdbc.query("SELECT * FROM library_reader WHERE id=?", this::readReader, id);
        if (rows.isEmpty()) throw missing("Không tìm thấy mã thẻ.");
        return rows.getFirst();
    }
    private Reader readReader(java.sql.ResultSet r, int n) throws java.sql.SQLException {
        return new Reader(r.getString("id"), r.getString("name"), r.getObject("expiry", LocalDate.class),
                r.getBoolean("locked"), r.getBoolean("personalized"));
    }
    private Loan readLoan(java.sql.ResultSet r, int n) throws java.sql.SQLException {
        return new Loan(r.getString("id"), r.getString("barcode"), r.getString("reader_id"), r.getObject("start_date", LocalDate.class),
                r.getObject("due", LocalDate.class), r.getObject("original_due", LocalDate.class),
                r.getObject("returned", LocalDate.class), r.getBoolean("renewed"),
                r.getString("return_condition"),r.getString("return_reason"),r.getObject("late",Boolean.class),
                r.getObject("returned_at",java.time.OffsetDateTime.class));
    }
    private boolean hasOverdue(String id, LocalDate date) {
        return count("SELECT COUNT(*) FROM library_loan WHERE reader_id=? AND returned IS NULL AND due<?", id, date) > 0;
    }
    private long count(String sql, Object... args) { return jdbc.queryForObject(sql, Long.class, args); }
    // Serialize eligibility-changing writes across backend instances and recheck after taking the lock.
    private void lock() { jdbc.queryForObject("SELECT id FROM library_guard WHERE id=1 FOR UPDATE", Integer.class); }
    private void audit(User actor, String action, String target) {
        jdbc.update("INSERT INTO library_audit (actor,action,target) VALUES (?,?,?)", actor.username(), action, target);
    }
    private static LocalDate today() { return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")); }
    private static String makeId(String prefix) { return prefix + "-" + UUID.randomUUID().toString().toUpperCase(java.util.Locale.ROOT); }
    private static String required(String value, int max) {
        if (value == null || value.isBlank() || value.strip().length() > max)
            throw invalid("Trường bắt buộc phải có từ 1 đến " + max + " ký tự.");
        return value.strip();
    }
    private static void requireChanged(int count, String message) { if (count == 0) throw missing(message); }
    private static ResponseStatusException missing(String message) { return new ResponseStatusException(HttpStatus.NOT_FOUND, message); }
    private static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }
    private static ResponseStatusException invalid(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    public record Reminder(long id, String loanId, String title, LocalDate due, String kind, boolean read) {}
    public record CatalogItem(String id, String title, String author, String isbn, String genre,
                              String description, boolean active, long availableCount) {}
    public record CatalogPage(List<CatalogItem> items, int total, int page, int size) {}

    private static String normalize(String s) {
        return java.text.Normalizer.normalize(s.toLowerCase(java.util.Locale.ROOT), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replace('đ','d').strip().replaceAll("\\s+", " ");
    }

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public CatalogPage catalog(User user, String q, String genre, String availability, int page, int size) {
        if (page < 1 || size < 1 || size > 100 || !Set.of("", "available", "empty").contains(availability))
            throw invalid("Trang hoặc bộ lọc không hợp lệ.");
        var data = snapshot(user);
        var counts = data.copies().stream().filter(c -> !c.retired() && !c.borrowed() && "Tốt".equals(c.condition()))
                .collect(java.util.stream.Collectors.groupingBy(Copy::bookId, java.util.stream.Collectors.counting()));
        String key = normalize(q);
        var collator = java.text.Collator.getInstance(java.util.Locale.forLanguageTag("vi"));
        var matches = data.books().stream().filter(Book::active)
                .filter(x -> genre.isEmpty() || genre.equals(x.genre()))
                .filter(x -> normalize(x.title()+" "+x.author()+" "+x.isbn()).contains(key))
                .filter(x -> availability.isEmpty() || counts.containsKey(x.id()) == availability.equals("available"))
                .sorted(java.util.Comparator.comparing(Book::title, collator).thenComparing(Book::id)).toList();
        var items = matches.stream().skip((long)(page-1)*size).limit(size)
                .map(x -> new CatalogItem(x.id(),x.title(),x.author(),x.isbn(),x.genre(),x.description(),true,
                        counts.getOrDefault(x.id(),0L))).toList();
        return new CatalogPage(items,matches.size(),page,size);
    }

    private String owner(User user) {
        if (!"reader".equals(user.role()) || user.readerId() == null)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chức năng dành cho độc giả.");
        return user.readerId();
    }

    public Reader profile(User user) { return reader(owner(user)); }

    @Transactional
    public void retireCopy(String barcode, User actor) {
        lock();
        String code = Accounts.identifier(barcode);
        if (count("SELECT count(*) FROM library_loan WHERE barcode=? AND returned IS NULL",code)>0)
            throw conflict("Bản đang được mượn.");
        if (jdbc.update("UPDATE library_copy SET retired=true WHERE barcode=? AND NOT retired", code)>0)
            audit(actor,"RETIRE_COPY",code);
        else if (count("SELECT count(*) FROM library_copy WHERE barcode=?",code)==0)
            throw missing("Không tìm thấy bản sao.");
    }

    @Transactional
    public int generateReminders(LocalDate date) {
        lock();
        int created = 0;
        for (int offset : new int[]{2,0,-1}) {
            String kind = offset == 2 ? "UPCOMING" : offset == 0 ? "DUE" : "OVERDUE";
            created += jdbc.update("""
                INSERT INTO library_reminder(loan_id,due,kind)
                SELECT l.id,l.due,? FROM library_loan l
                WHERE l.returned IS NULL AND l.due=? AND NOT EXISTS (
                    SELECT 1 FROM library_reminder n WHERE n.loan_id=l.id AND n.due=l.due AND n.kind=?)
                """,kind,date.plusDays(offset),kind);
        }
        return created;
    }

    public List<Reminder> reminders(User user) {
        return jdbc.query("""
            SELECT n.id,n.loan_id,b.title,n.due,n.kind,n.read_at FROM library_reminder n
            JOIN library_loan l ON l.id=n.loan_id
            JOIN library_copy c ON c.barcode=l.barcode JOIN library_book b ON b.id=c.book_id
            WHERE l.reader_id=? AND n.invalidated_at IS NULL AND l.returned IS NULL AND l.due=n.due
            ORDER BY n.created_at DESC,n.id DESC
            """,(rs,i) -> new Reminder(rs.getLong("id"),rs.getString("loan_id"),rs.getString("title"),
                rs.getObject("due",LocalDate.class),rs.getString("kind"),rs.getObject("read_at")!=null),owner(user));
    }

    @Transactional
    public void markRead(User user, long id) {
        requireChanged(jdbc.update("""
            UPDATE library_reminder SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP)
            WHERE id=? AND invalidated_at IS NULL AND loan_id IN
            (SELECT id FROM library_loan WHERE reader_id=? AND returned IS NULL)
            """,id,owner(user)), "Không tìm thấy thông báo.");
    }

    private void invalidate(String loanId) {
        jdbc.update("UPDATE library_reminder SET invalidated_at=CURRENT_TIMESTAMP WHERE loan_id=? AND invalidated_at IS NULL",loanId);
    }

    public List<String> popular(Set<String> excluded) {
        var date = today();
        return jdbc.queryForList("""
            SELECT b.id FROM library_book b JOIN library_copy c ON c.book_id=b.id
            JOIN library_loan l ON l.barcode=c.barcode
            WHERE b.active AND l.start_date BETWEEN ? AND ?
              AND EXISTS (SELECT 1 FROM library_copy a WHERE a.book_id=b.id AND NOT a.retired
                AND a.condition='Tốt' AND NOT EXISTS
                (SELECT 1 FROM library_loan open_loan WHERE open_loan.barcode=a.barcode AND open_loan.returned IS NULL))
            GROUP BY b.id,b.title ORDER BY count(*) DESC,b.title,b.id
            """,String.class,date.minusDays(29),date).stream().filter(id -> !excluded.contains(id)).limit(5).toList();
    }
}
