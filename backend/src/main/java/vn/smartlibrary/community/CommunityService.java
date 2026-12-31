package vn.smartlibrary.community;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.accounts.Accounts.User;

@Service
@Transactional
public class CommunityService {
    public record Input(Integer version, String type, String title, String body, String categoryId, List<String> bookIds,
                        List<String> hashtags, boolean spoiler, boolean allowAiReuse, String parentId,
                        OffsetDateTime eventStart, OffsetDateTime eventEnd, String place) {}
    public record Preference(String alias, boolean showBadge, Boolean communityOptIn, boolean personalized) {}
    public record Category(String name, Boolean active) {}
    public record ReportInput(String targetType,String targetId,String reason,String detail) {}
    public record Report(String id,String status) {}
    public record ReportView(String id,String reason,String detail,String status,String resolution,Entry entry) {}
    public record DecisionLog(int version,String actor,String action,String reason,OffsetDateTime decidedAt) {}
    public record Moderation(Entry entry,List<DecisionLog> history) {}
    public record Rating(Double average, int count, Integer myStars, boolean canRate) {}
    public record BookTag(String id, String title, String author, boolean active, boolean verified, int availableCount,
                          List<String> shelves, Double average, int count, boolean saved) {}
    public record Page<T>(List<T> items, int total, int page, int size) {}
    public record Entry(String id, int version, String type, String author, boolean staff, boolean mine,
                        String status, String reason, String title, String body, String categoryId, List<String> hashtags,
                        boolean spoiler, boolean masked, boolean allowAiReuse, String parentId, String postId,
                        OffsetDateTime eventStart, OffsetDateTime eventEnd, String place, OffsetDateTime publishedAt,
                        List<BookTag> books, int likes, int helpful, int comments, boolean liked, boolean bookmarked,
                        boolean markedHelpful, boolean editing, boolean featured, OffsetDateTime submittedAt) {}
    private record Row(String id, String author, String kind, String post, String parent, Integer published, Integer working, String hidden) {}
    private static final Set<String> TYPES = Set.of("REVIEW","REFLECTION","LIST","TIPS","ANNOUNCEMENT","EVENT");
    private final JdbcTemplate db;
    public CommunityService(JdbcTemplate db) { this.db = db; }

    private static ResponseStatusException error(HttpStatus code, String text) {
        return new ResponseStatusException(code,text);
    }
    private static void require(boolean ok, String text) {
        if (!ok) throw error(HttpStatus.BAD_REQUEST,text);
    }
    private static void check(boolean ok, String text) {
        if (!ok) throw error(HttpStatus.CONFLICT,text);
    }
    private static ResponseStatusException missing() {
        return error(HttpStatus.NOT_FOUND,"Không tìm thấy nội dung.");
    }
    private static void forbid(boolean forbidden) {
        if (forbidden) throw error(HttpStatus.FORBIDDEN,"Bạn không có quyền thực hiện thao tác này.");
    }
    private static String reader(User user) {
        forbid(user.readerId()==null);
        return user.readerId();
    }
    private static String clean(String text) { return text==null ? "" : text.strip(); }
    private static String normalized(String text) {
        return java.text.Normalizer.normalize(clean(text).toLowerCase(Locale.ROOT),java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replace('đ','d').replaceAll("\\s+", " ");
    }
    private int count(String sql, Object... args) { return db.queryForObject(sql,Integer.class,args); }
    private void lock() { db.queryForObject("SELECT id FROM community_guard WHERE id=1 FOR UPDATE",Integer.class); }
    private static Row row(ResultSet rs, int n) throws SQLException {
        return new Row(rs.getString("id"),rs.getString("author"),rs.getString("kind"),rs.getString("post_id"),
                rs.getString("parent_id"),rs.getObject("published",Integer.class),rs.getObject("working",Integer.class),rs.getString("hidden_reason"));
    }
    private Row find(String id, boolean comment) {
        var found = db.query("SELECT * FROM community_entry WHERE id=? AND NOT deleted",CommunityService::row,id);
        if (found.isEmpty() || (found.getFirst().post()!=null)!=comment) throw missing();
        return found.getFirst();
    }
    private Row visible(String id, boolean comment) {
        Row row=find(id,comment);
        if (row.published()==null || row.hidden()!=null) throw missing();
        if (comment) {
            visible(row.post(),false);
            if (row.parent()!=null) visible(row.parent(),true);
        }
        return row;
    }
    private Row owned(User user, String id, boolean comment) {
        Row row=find(id,comment);
        if (!row.author().equals(user.username())) throw missing();
        if (comment && !visibleBranch(row)) throw missing();
        return row;
    }
    private static int latest(Row row) { return row.working()!=null ? row.working() : row.published(); }
    private static void version(Row row,Integer expected) {
        check(expected!=null && latest(row)==expected,"Nội dung đã thay đổi. Hãy tải lại bản mới nhất.");
    }
    private String status(Row row) {
        return db.queryForObject("SELECT status FROM community_revision WHERE entry_id=? AND version=?",String.class,row.id(),latest(row));
    }
    private List<String> bookIds(Row row, int version) {
        return db.queryForList("SELECT book_id FROM community_book WHERE entry_id=? AND version=? ORDER BY position",
                String.class,row.id(),version);
    }
    private void validateBooks(List<String> books) {
        for (String id : books) require(count("SELECT count(*) FROM library_book WHERE active AND id=?",id)==1,
                "Sách không còn lưu hành hoặc không tồn tại.");
    }
    private static void validateType(User user, String type) {
        require(type!=null && TYPES.contains(type),"Loại bài không hợp lệ.");
        forbid((type.equals("EVENT") || type.equals("ANNOUNCEMENT")) && !"staff".equals(user.role()));
    }

    public Preference preferences(User user) {
        var profile=profile(user);
        if(profile!=null) return profile;
        lock();
        profile=profile(user);
        if(profile!=null) return profile;
        String alias="Bạn đọc "+UUID.randomUUID().toString().substring(0,8);
        db.update("INSERT INTO community_profile(username,alias) VALUES (?,?)",user.username(),alias);
        return profile(user);
    }
    private Preference profile(User user) {
        var profiles=db.query("""
            SELECT p.alias,p.show_badge,p.consent_at,r.personalized FROM community_profile p
            LEFT JOIN library_reader r ON r.id=? WHERE p.username=?
            """,(rs,i)->new Preference(rs.getString(1),rs.getBoolean(2),
                rs.getBoolean(4) && rs.getObject(3)!=null,rs.getBoolean(4)),user.readerId(),user.username());
        return profiles.isEmpty()?null:profiles.getFirst();
    }
    public Preference preferences(User user, Preference input) {
        lock();
        String alias=clean(input.alias()).replaceAll("\\s+", " ");
        require(alias.length()>=2 && alias.length()<=40 && !alias.contains("@"),"Tên hiển thị cần từ 2 đến 40 ký tự.");
        require(count("SELECT count(*) FROM library_account WHERE username=UPPER(?)",alias)==0,
                "Hãy chọn tên hiển thị khác mã tài khoản.");
        preferences(user);
        db.update("UPDATE community_profile SET alias=?,show_badge=? WHERE username=?",alias,input.showBadge(),user.username());
        if(Boolean.TRUE.equals(input.communityOptIn())) {
            check(profile(user).personalized(),"Hãy bật gợi ý theo lịch sử mượn trước.");
            db.update("UPDATE community_profile SET consent_at=CURRENT_TIMESTAMP WHERE username=? AND consent_at IS NULL",user.username());
        } else if(Boolean.FALSE.equals(input.communityOptIn())) {
            db.update("UPDATE community_profile SET consent_at=NULL WHERE username=?",user.username());
            db.update("DELETE FROM community_read WHERE username=?",user.username());
        }
        return profile(user);
    }
    public void read(User user,String id) {
        lock();
        visible(id,false);
        if(!preferences(user).communityOptIn()) return;
        var day=java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        if(count("SELECT count(*) FROM community_read WHERE username=? AND entry_id=? AND read_day=?",user.username(),id,day)==0)
            db.update("INSERT INTO community_read(username,entry_id,read_day) VALUES (?,?,?)",user.username(),id,day);
    }
    public List<Map<String,Object>> categories() {
        return db.queryForList("SELECT id,name,active FROM community_category ORDER BY name");
    }

    public Entry create(User user, Input input, String post) {
        lock();
        boolean comment=post!=null;
        String kind=comment ? "COMMENT" : input.type();
        if (comment) {
            visible(post,false);
            if (input.parentId()!=null) {
                Row parent=visible(input.parentId(),true);
                require(parent.post().equals(post) && parent.parent()==null,"Chỉ trả lời bình luận gốc của bài này.");
            }
        } else {
            validateType(user,kind);
            require(input.parentId()==null,"Bài viết không có bình luận cha.");
        }
        preferences(user);
        String id=UUID.randomUUID().toString();
        db.update("INSERT INTO community_entry(id,author,kind,post_id,parent_id,working) VALUES (?,?,?,?,?,1)",
                id,user.username(),kind,post,input.parentId());
        Row row=find(id,comment);
        save(row,input,1);
        return view(user,row,true,true);
    }

    public Entry edit(User user,String id,boolean comment,Input input) {
        lock();
        Row row=owned(user,id,comment);
        version(row,input.version());
        check(row.hidden()==null,"Nội dung đang bị ẩn.");
        check(!"PENDING".equals(status(row)),"Bản đang chờ duyệt. Hãy rút trước khi sửa.");
        if (!comment) require(row.kind().equals(input.type()),"Không thể đổi loại bài.");
        save(row,input,count("SELECT max(version) FROM community_revision WHERE entry_id=?",id)+1);
        return view(user,find(id,comment),true,true);
    }

    private void save(Row row,Input input,int version) {
        boolean comment=row.post()!=null;
        String title=comment ? "" : clean(input.title()).replaceAll("\\s+"," ");
        String body=clean(input.body());
        require(title.length()<=150 && body.length()<=(comment?2000:20000),"Nội dung vượt giới hạn.");
        if (comment) require(!body.isBlank(),"Hãy nhập bình luận.");
        var books=input.bookIds()==null ? List.<String>of() : input.bookIds();
        require(books.size()<=(comment?3:10) && books.stream().noneMatch(Objects::isNull) && new HashSet<>(books).size()==books.size(),"Kiểm tra lại sách được gắn.");
        validateBooks(books);
        if (!comment && row.published()!=null)
            check(new HashSet<>(bookIds(row,row.published())).equals(new HashSet<>(books)),"Hãy tạo bài mới nếu thay đổi sách đã gắn.");
        var tags=new LinkedHashSet<String>();
        if (!comment && input.hashtags()!=null) for (String raw : input.hashtags()) {
            String tag=clean(raw).replaceFirst("^#","").toLowerCase(Locale.ROOT);
            require(tag.matches("[\\p{L}\\p{N}_]{2,30}"),"Hashtag cần 2–30 chữ, số hoặc dấu gạch dưới.");
            tags.add(tag);
        }
        require(tags.size()<=5,"Tối đa 5 hashtag.");
        String category=comment ? null : input.categoryId();
        if (category!=null) require(count("SELECT count(*) FROM community_category WHERE active AND id=?",category)==1,"Chuyên mục không hợp lệ.");
        boolean event=row.kind().equals("EVENT");
        require(clean(input.place()).length()<=250,"Địa điểm quá dài.");
        db.update("""
            INSERT INTO community_revision(entry_id,version,title,body,category_id,hashtags,spoiler,allow_ai,event_start,event_end,place,status,submitted_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,row.id(),version,title,body,category,String.join(" ",tags),input.spoiler(),input.allowAiReuse(),
                event?input.eventStart():null,event?input.eventEnd():null,event?clean(input.place()):null,
                comment?"PENDING":"DRAFT",comment?OffsetDateTime.now():null);
        if(input.allowAiReuse()) db.update("UPDATE community_revision SET reuse_changed_at=CURRENT_TIMESTAMP WHERE entry_id=? AND version=?",row.id(),version);
        for(int i=0;i<books.size();i++) db.update("INSERT INTO community_book VALUES (?,?,?,?)",row.id(),version,books.get(i),i);
        db.update("UPDATE community_entry SET working=? WHERE id=?",version,row.id());
    }

    private void validateSubmission(Row row) {
        validateBooks(bookIds(row,latest(row)));
        if (row.post()!=null) {
            visible(row.post(),false);
            if (row.parent()!=null) visible(row.parent(),true);
            return;
        }
        var data=db.queryForMap("SELECT * FROM community_revision WHERE entry_id=? AND version=?",row.id(),latest(row));
        require(((String)data.get("title")).length()>=5 && ((String)data.get("body")).length()>=50,
                "Tiêu đề cần ít nhất 5 ký tự và nội dung cần ít nhất 50 ký tự.");
        require(count("SELECT count(*) FROM community_category WHERE id=? AND active",data.get("category_id"))==1,"Hãy chọn chuyên mục.");
        int size=bookIds(row,latest(row)).size();
        require(!row.kind().equals("REVIEW") || size==1,"Review cần đúng một đầu sách.");
        require(!row.kind().equals("LIST") || size>=2,"Danh sách cần ít nhất hai đầu sách.");
        if(row.kind().equals("EVENT")) {
            var dates=db.queryForObject("SELECT event_start,event_end FROM community_revision WHERE entry_id=? AND version=?",
                (rs,n) -> new OffsetDateTime[]{rs.getObject(1,OffsetDateTime.class),rs.getObject(2,OffsetDateTime.class)},row.id(),latest(row));
            require(dates[0]!=null && dates[1]!=null && dates[1].isAfter(dates[0]) && !clean((String)data.get("place")).isEmpty(),
                    "Hãy nhập địa điểm và thời gian sự kiện hợp lệ.");
        }
    }

    public Entry submit(User user,String id,Integer expected,boolean withdraw) {
        lock();
        Row row=owned(user,id,false);
        version(row,expected);
        check(row.hidden()==null,"Nội dung đang bị ẩn.");
        check(status(row).equals(withdraw?"PENDING":"DRAFT"),"Trạng thái bài đã thay đổi.");
        if(!withdraw) validateSubmission(row);
        db.update("UPDATE community_revision SET status=?,submitted_at=CURRENT_TIMESTAMP WHERE entry_id=? AND version=?",
                withdraw?"DRAFT":"PENDING",id,expected);
        return view(user,row,true,true);
    }

    public Entry decide(User staff,String id,boolean comment,Integer expected,String action,String reason,boolean spoiler) {
        lock();
        forbid(!"staff".equals(staff.role()));
        Row row=find(id,comment);
        if("HIDE".equals(action)||"RESTORE".equals(action))
            return visibility(staff,row,expected,"HIDE".equals(action),clean(reason));
        version(row,expected);
        check(row.hidden()==null,"Nội dung đang bị ẩn.");
        check(status(row).equals("PENDING"),"Nội dung đã được xử lý.");
        require("APPROVE".equals(action) || "REJECT".equals(action),"Quyết định không hợp lệ.");
        boolean approve="APPROVE".equals(action);
        reason=clean(reason);
        require(reason.length()<=500 && (approve || !reason.isEmpty()),"Hãy nhập lý do từ chối từ 1 đến 500 ký tự.");
        if(approve) {
            forbid(row.author().equals(staff.username()) && !Set.of("EVENT","ANNOUNCEMENT").contains(row.kind()));
            validateSubmission(row);
            db.update("UPDATE community_entry SET published=working,working=NULL WHERE id=?",id);
            db.update("""
                UPDATE community_revision SET status='PUBLISHED',published_at=CURRENT_TIMESTAMP,
                spoiler=(spoiler OR ?) WHERE entry_id=? AND version=?
                """,spoiler,id,expected);
        } else db.update("UPDATE community_revision SET status='REJECTED',reason=? WHERE entry_id=? AND version=?",reason,id,expected);
        log(staff,row,expected,action,reason);
        return view(staff,find(id,comment),true,true);
    }

    public void delete(User user,String id,boolean comment,int expected) {
        lock();
        Row row=owned(user,id,comment);
        version(row,expected);
        db.update("""
            UPDATE community_report SET status='DISMISSED',open_key=NULL,resolution='Đối tượng đã xóa',
            resolved_at=CURRENT_TIMESTAMP WHERE status='OPEN' AND entry_id IN
            (SELECT id FROM community_entry WHERE id=? OR parent_id=? OR post_id=?)
            """,id,id,id);
        db.update("UPDATE community_entry SET featured_at=NULL,deleted=true WHERE id=? OR parent_id=? OR post_id=?",id,id,id);
    }
    public void reuse(User user,String id,boolean comment,int version,boolean enabled) {
        lock();
        Row row=owned(user,id,comment);
        check(Objects.equals(row.published(),version) || Objects.equals(row.working(),version),"Phiên bản không còn hiệu lực.");
        db.update("UPDATE community_revision SET allow_ai=?,reuse_changed_at=CURRENT_TIMESTAMP WHERE entry_id=? AND version=?",enabled,id,version);
    }

    private boolean returned(String reader,String book) {
        return reader!=null && count("""
            SELECT count(*) FROM library_loan l JOIN library_copy c ON c.barcode=l.barcode
            WHERE l.reader_id=? AND c.book_id=? AND l.returned IS NOT NULL
            """,reader,book)>0;
    }

    private Rating rating(User viewer,String id,boolean active) {
        var stats=db.queryForMap("SELECT COUNT(*) AS total, AVG(CAST(stars AS DECIMAL(8,2))) AS mean FROM book_review WHERE book_id=?",id);
        int total=((Number)stats.get("total")).intValue();
        Double average=total==0?null:Math.round(((Number)stats.get("mean")).doubleValue()*10)/10.0;
        var mine=db.queryForList("SELECT stars FROM book_review WHERE book_id=? AND reader_id=?",Integer.class,id,viewer.readerId());
        return new Rating(average,total,mine.isEmpty()?null:mine.getFirst(),active && returned(viewer.readerId(),id));
    }
    public Rating rating(User user,String id) {
        if(count("SELECT count(*) FROM library_book WHERE active AND id=?",id)==0) throw missing();
        return rating(user,id,true);
    }
    public Rating rate(User user,String id,Integer stars) {
        lock();
        String owner=reader(user);
        require(stars!=null && stars>=1 && stars<=5,"Chọn từ 1 đến 5 sao.");
        check(rating(user,id).canRate(),"Bạn cần trả sách trước khi đánh giá.");
        if(db.update("UPDATE book_review SET stars=? WHERE reader_id=? AND book_id=?",stars,owner,id)==0)
            db.update("INSERT INTO book_review VALUES (?,?,?)",owner,id,stars);
        return rating(user,id,true);
    }
    public void removeRating(User user,String id) {
        lock();
        db.update("DELETE FROM book_review WHERE reader_id=? AND book_id=?",reader(user),id);
    }

    private BookTag tag(User viewer,String id,String verifiedReader) {
        var book=db.queryForMap("SELECT title,author,active FROM library_book WHERE id=?",id);
        boolean active=(boolean)book.get("active");
        var shelves=active ? db.queryForList("""
            SELECT c.shelf FROM library_copy c WHERE c.book_id=? AND NOT c.retired AND c.condition='Tốt'
            AND NOT EXISTS (SELECT 1 FROM library_loan l WHERE l.barcode=c.barcode AND l.returned IS NULL)
            ORDER BY c.shelf
            """,String.class,id) : List.<String>of();
        var rating=rating(viewer,id,active);
        boolean saved=viewer.readerId()!=null && count("SELECT count(*) FROM reading_wishlist WHERE reader_id=? AND book_id=?",viewer.readerId(),id)>0;
        return new BookTag(id,(String)book.get("title"),(String)book.get("author"),active,returned(verifiedReader,id),
                shelves.size(),shelves.stream().distinct().toList(),rating.average(),rating.count(),saved);
    }
    public void wishlist(User viewer,String id,boolean enabled) {
        lock();
        String owner=reader(viewer);
        if(!enabled) {
            db.update("DELETE FROM reading_wishlist WHERE reader_id=? AND book_id=?",owner,id);
            return;
        }
        validateBooks(List.of(id));
        if(count("SELECT count(*) FROM reading_wishlist WHERE reader_id=? AND book_id=?",owner,id)==0)
            db.update("INSERT INTO reading_wishlist(reader_id,book_id) VALUES (?,?)",owner,id);
    }
    public Page<BookTag> wishlist(User viewer,int page,int size) {
        var ids=db.queryForList("SELECT book_id FROM reading_wishlist WHERE reader_id=? ORDER BY saved_at DESC,book_id",
                String.class,reader(viewer));
        return page(ids.stream().map(id -> tag(viewer,id,null)).toList(),page,size);
    }

    public void interact(User viewer,String id,boolean comment,String kind,boolean enabled) {
        lock();
        require(comment ? Set.of("like","helpful").contains(kind) : Set.of("like","bookmark").contains(kind),"Tương tác không hợp lệ.");
        if(!enabled) {
            db.update("DELETE FROM community_interaction WHERE username=? AND entry_id=? AND kind=?",viewer.username(),id,kind);
            return;
        }
        Row row=visible(id,comment);
        forbid(kind.equals("helpful") && row.author().equals(viewer.username()));
        if(!has(viewer,id,kind)) db.update("INSERT INTO community_interaction(username,entry_id,kind) VALUES (?,?,?)",viewer.username(),id,kind);
    }
    private boolean has(User viewer,String id,String kind) {
        return count("SELECT count(*) FROM community_interaction WHERE username=? AND entry_id=? AND kind=?",viewer.username(),id,kind)>0;
    }
    private int interactions(String id,String kind) {
        return count("SELECT count(*) FROM community_interaction WHERE entry_id=? AND kind=?",id,kind);
    }

    private Entry view(User viewer,Row row,boolean working,boolean reveal) {
        return view(viewer,row,working,reveal,working?latest(row):row.published());
    }
    private Entry view(User viewer,Row row,boolean working,boolean reveal,int version) {
        var author=db.queryForMap("""
            SELECT p.alias,p.show_badge,a.reader_id,a.role FROM community_profile p
            JOIN library_account a ON a.username=p.username WHERE p.username=?
            """,row.author());
        boolean mine=viewer.username().equals(row.author());
        String verifiedReader=(boolean)author.get("show_badge")?(String)author.get("reader_id"):null;
        var revision=db.queryForObject("SELECT * FROM community_revision WHERE entry_id=? AND version=?",
                (rs,n) -> new Input(version,row.kind(),rs.getString("title"),rs.getString("body"),rs.getString("category_id"),
                    bookIds(row,version),rs.getString("hashtags").isBlank()?List.of():List.of(rs.getString("hashtags").split(" ")),
                    rs.getBoolean("spoiler"),rs.getBoolean("allow_ai"),row.parent(),rs.getObject("event_start",OffsetDateTime.class),
                    rs.getObject("event_end",OffsetDateTime.class),rs.getString("place")),row.id(),version);
        boolean hidden=row.hidden()!=null;
        boolean masked=(hidden && (mine || !"staff".equals(viewer.role()))) || revision.spoiler() && !reveal;
        List<BookTag> books=masked?List.of():revision.bookIds().stream().map(id -> tag(viewer,id,verifiedReader)).toList();
        int replies=masked?0:count("""
            SELECT count(*) FROM community_entry c WHERE c.post_id=? AND c.hidden_reason IS NULL AND NOT c.deleted AND c.published IS NOT NULL
            AND (c.parent_id IS NULL OR EXISTS (SELECT 1 FROM community_entry p
                JOIN community_revision r ON r.entry_id=p.id AND r.version=p.published
                WHERE p.id=c.parent_id AND p.hidden_reason IS NULL AND NOT p.deleted AND NOT r.spoiler))
            """,row.id());
        var time=db.queryForObject("SELECT published_at FROM community_revision WHERE entry_id=? AND version=?",
                (rs,n)->rs.getObject(1,OffsetDateTime.class),row.id(),version);
        String reason=working?db.queryForObject("SELECT reason FROM community_revision WHERE entry_id=? AND version=?",
                String.class,row.id(),version):null;
        var meta=db.queryForObject("""
            SELECT e.featured_at,r.submitted_at FROM community_entry e JOIN community_revision r ON e.id=r.entry_id
            WHERE e.id=? AND r.version=?
            """,(rs,n)->new OffsetDateTime[]{rs.getObject(1,OffsetDateTime.class),rs.getObject(2,OffsetDateTime.class)},row.id(),version);
        if(working && row.published()!=null && row.working()!=null)
            time=db.queryForObject("SELECT published_at FROM community_revision WHERE entry_id=? AND version=?",
                (rs,n)->rs.getObject(1,OffsetDateTime.class),row.id(),row.published());
        return new Entry(row.id(),version,row.kind(),(String)author.get("alias"),"staff".equals(author.get("role")),mine,
                hidden?"HIDDEN":working?status(row):"PUBLISHED",hidden?row.hidden():reason,masked?null:revision.title(),masked?null:revision.body(),
                masked?null:revision.categoryId(),masked?List.of():revision.hashtags(),revision.spoiler(),masked,
                mine && revision.allowAiReuse(),row.parent(),row.post(),masked?null:revision.eventStart(),
                masked?null:revision.eventEnd(),masked?null:revision.place(),time,books,
                interactions(row.id(),"like"),interactions(row.id(),"helpful"),replies,has(viewer,row.id(),"like"),
                has(viewer,row.id(),"bookmark"),has(viewer,row.id(),"helpful"),mine && row.working()!=null,meta[0]!=null,meta[1]);
    }
    public Entry entry(User user,String id,boolean comment,boolean reveal,boolean mine) {
        Row row=mine?owned(user,id,comment):visible(id,comment);
        if(comment && !mine && (hasSpoiler(visible(row.post(),false)) ||
                row.parent()!=null && hasSpoiler(visible(row.parent(),true)))) throw missing();
        return view(user,row,mine,reveal);
    }

    private static <T> Page<T> page(List<T> list,int page,int size) {
        require(page>0 && size>0 && size<=50,"Trang hoặc kích thước trang không hợp lệ.");
        int start=(int)Math.min((long)(page-1)*size,list.size());
        return new Page<>(list.subList(start,Math.min(start+size,list.size())),list.size(),page,size);
    }

    public Page<Entry> posts(User viewer,String query,String type,String category,String book,int page,int size) {
        return posts(viewer,query,type,category,book,page,size,false);
    }
    public Page<Entry> posts(User viewer,String query,String type,String category,String book,int page,int size,boolean featured) {
        var rows=db.query("""
            SELECT e.* FROM community_entry e JOIN community_revision r ON r.entry_id=e.id AND r.version=e.published
            WHERE e.post_id IS NULL AND NOT e.deleted AND e.hidden_reason IS NULL
            AND (NOT ? OR e.featured_at IS NOT NULL)
            ORDER BY CASE WHEN ? THEN e.featured_at ELSE r.published_at END DESC,e.id DESC
            """,CommunityService::row,featured,featured);
        String key=normalized(query);
        if (key.isEmpty() && category.isEmpty() && book.isEmpty()) {
            var selected=page(rows.stream().filter(row->type.isBlank() || row.kind().equals(type)).toList(),page,size);
            return new Page<>(selected.items().stream().map(row->view(viewer,row,false,false)).toList(),selected.total(),page,size);
        }
        var result=rows.stream().filter(row->type.isBlank() || row.kind().equals(type))
                .map(row->view(viewer,row,false,false))
                .filter(entry -> category.isBlank() || category.equals(entry.categoryId()))
                .filter(entry -> book.isBlank() || entry.books().stream().anyMatch(tag->tag.id().equals(book)))
                .filter(entry -> key.isEmpty() || !entry.masked() && normalized(entry.title()+" "+String.join(" ",entry.hashtags())+" "+
                        entry.books().stream().map(BookTag::title).collect(java.util.stream.Collectors.joining(" "))).contains(key))
                .toList();
        return page(result,page,size);
    }
    private boolean hasSpoiler(Row row) {
        return Boolean.TRUE.equals(db.queryForObject("SELECT spoiler FROM community_revision WHERE entry_id=? AND version=?",
                Boolean.class,row.id(),row.published()));
    }
    public Page<Entry> comments(User user,String id,int page,int size,boolean reveal) {
        Row post=visible(id,false);
        if(!reveal && hasSpoiler(post)) return page(List.of(),page,size);
        var rows=db.query("""
            SELECT e.* FROM community_entry e WHERE e.post_id=? AND e.hidden_reason IS NULL AND NOT e.deleted AND e.published IS NOT NULL
            AND (e.parent_id IS NULL OR EXISTS (SELECT 1 FROM community_entry p WHERE p.id=e.parent_id AND p.hidden_reason IS NULL AND NOT p.deleted))
            ORDER BY e.created_at DESC,e.id DESC
            """,CommunityService::row,id);
        var result=new ArrayList<Row>();
        for (var parent:rows) if(parent.parent()==null) {
            result.add(parent);
            if(!hasSpoiler(parent)) for(var reply:rows.reversed()) if(parent.id().equals(reply.parent())) result.add(reply);
        }
        var selected=page(result,page,size);
        return new Page<>(selected.items().stream().map(row->view(user,row,false,false)).toList(),selected.total(),page,size);
    }
    public Page<Entry> personal(User viewer,String scope,int page,int size) {
        String clause=switch(scope) {
            case "posts" -> "e.author=? AND e.post_id IS NULL";
            case "comments" -> "e.author=? AND e.post_id IS NOT NULL";
            case "bookmarks" -> "e.hidden_reason IS NULL AND e.published IS NOT NULL AND EXISTS (SELECT 1 FROM community_interaction i WHERE i.entry_id=e.id AND i.username=? AND i.kind='bookmark')";
            default -> throw missing();
        };
        var rows=db.query("""
            SELECT e.* FROM community_entry e WHERE NOT e.deleted AND
            """+clause+" ORDER BY e.created_at DESC,e.id DESC",CommunityService::row,
                viewer.username());
        if(scope.equals("comments")) rows=rows.stream().filter(this::visibleBranch).toList();
        var selected=page(rows,page,size);
        var result=selected.items().stream().map(row->view(viewer,row,!scope.equals("bookmarks"),!scope.equals("bookmarks"))).toList();
        return new Page<>(result,selected.total(),page,size);
    }

    private boolean visibleBranch(Row row) {
        if(row.post()==null) return true;
        return count("""
            SELECT count(*) FROM community_entry WHERE (id=? OR id=?) AND NOT deleted
                AND published IS NOT NULL AND hidden_reason IS NULL
            """,row.post(),row.parent())==(row.parent()==null?1:2);
    }

    public void category(User user,String id,Category input) {
        forbid(!"staff".equals(user.role()));
        lock();
        String name=clean(input.name()).replaceAll("\\s+"," ");
        String key=normalized(name);
        require(!key.isEmpty() && name.length()<=80 && key.length()<=160,"Tên chuyên mục cần từ 1 đến 80 ký tự.");
        for(var category:categories()) {
            if(!category.get("id").equals(id)) check(!key.equals(normalized((String)category.get("name"))),"Chuyên mục đã tồn tại.");
        }
        if(id==null) {
            db.update("INSERT INTO community_category(id,name,name_key,active) VALUES (?,?,?,?)",
                    UUID.randomUUID().toString().substring(0,24),name,key,!Boolean.FALSE.equals(input.active()));
        } else {
            require(input.active()!=null,"Cần chọn trạng thái chuyên mục.");
            if(db.update("UPDATE community_category SET name=?,name_key=?,active=? WHERE id=?",name,key,input.active(),id)==0) throw missing();
        }
    }

    public void feature(User staff,String id,boolean enabled) {
        forbid(!"staff".equals(staff.role()));
        lock();
        Row row=visible(id,false);
        db.update("UPDATE community_entry SET featured_at="+(enabled?"COALESCE(featured_at,CURRENT_TIMESTAMP)":"NULL")+" WHERE id=?",id);
        log(staff,row,row.published(),enabled?"FEATURE":"UNFEATURE","");
    }

    private void log(User staff,Row row,int version,String action,String reason) {
        db.update("INSERT INTO community_decision(entry_id,version,actor,action,reason) VALUES (?,?,?,?,?)",
            row.id(),version,staff.username(),action,reason);
    }

    public Moderation moderation(User staff,String id,boolean comment) {
        forbid(!"staff".equals(staff.role()));
        Row row=find(id,comment);
        if(row.published()==null && "DRAFT".equals(status(row))) throw missing();
        boolean working=row.working()!=null && !"DRAFT".equals(status(row));
        var history=db.query("""
            SELECT version,actor,action,reason,decided_at FROM community_decision WHERE entry_id=? ORDER BY id DESC
            """,(rs,n)->new DecisionLog(rs.getInt(1),rs.getString(2),rs.getString(3),rs.getString(4),
                rs.getObject(5,OffsetDateTime.class)),id);
        return new Moderation(view(staff,row,working,true),history);
    }

    public Page<Entry> queue(User staff,String state,String kind,int page,int size) {
        forbid(!"staff".equals(staff.role()));
        require(Set.of("PENDING","HIDDEN","PUBLISHED","REJECTED").contains(state) &&
                Set.of("","post","comment").contains(kind),"Bộ lọc không hợp lệ.");
        String clause=switch(state) {
            case "HIDDEN" -> "e.hidden_reason IS NOT NULL";
            case "PUBLISHED" -> "e.hidden_reason IS NULL AND e.published IS NOT NULL";
            default -> "e.hidden_reason IS NULL AND r.version=e.working AND r.status=?";
        };
        String filter=kind.isEmpty()?"":kind.equals("post")?" AND e.post_id IS NULL":" AND e.post_id IS NOT NULL";
        var rows=db.query("""
            SELECT e.* FROM community_entry e JOIN community_revision r
            ON r.entry_id=e.id AND r.version=COALESCE(e.working,e.published)
            WHERE NOT e.deleted AND
            """+clause+filter+" ORDER BY r.submitted_at DESC,e.id DESC",CommunityService::row,
            Set.of("PENDING","REJECTED").contains(state)?new Object[]{state}:new Object[]{});
        var selected=page(rows.stream().filter(this::visibleBranch).toList(),page,size);
        boolean working=!"PUBLISHED".equals(state);
        return new Page<>(selected.items().stream().map(row->view(staff,row,working,true)).toList(),selected.total(),page,size);
    }

    private Entry visibility(User staff,Row row,Integer expected,boolean hide,String reason) {
        check(row.published()!=null && row.published().equals(expected),"Phiên bản công khai đã thay đổi.");
        check(hide==(row.hidden()==null),"Trạng thái đã thay đổi.");
        require(reason.length()<=500 && (!hide || !reason.isBlank()),"Hãy nhập lý do ẩn từ 1 đến 500 ký tự.");
        check(visibleBranch(row),"Nội dung gốc đang bị ẩn.");
        if(hide) {
            if(row.working()!=null) {
                db.update("UPDATE community_revision SET status='REJECTED',reason=? WHERE entry_id=? AND version=?",reason,row.id(),row.working());
                log(staff,row,row.working(),"REJECT",reason);
            }
            db.update("UPDATE community_entry SET hidden_reason=?,working=NULL,featured_at=NULL WHERE id=?",reason,row.id());
        } else {
            validateBooks(bookIds(row,expected));
            db.update("UPDATE community_entry SET hidden_reason=NULL WHERE id=?",row.id());
        }
        log(staff,row,expected,hide?"HIDE":"RESTORE",reason);
        return view(staff,find(row.id(),row.post()!=null),false,true);
    }

    public Report report(User user,ReportInput input) {
        lock();
        require("post".equals(input.targetType()) || "comment".equals(input.targetType()),"Loại nội dung không hợp lệ.");
        Row row=visible(input.targetId(),"comment".equals(input.targetType()));
        String detail=clean(input.detail());
        require(input.reason()!=null && Set.of("SPAM","ABUSE","PERSONAL_DATA","SPOILER","OTHER").contains(input.reason()) &&
            detail.length()<=500 && (!"OTHER".equals(input.reason()) || !detail.isBlank()),"Chọn lý do và mô tả tối đa 500 ký tự.");
        check(count("SELECT count(*) FROM community_report WHERE reporter=? AND open_key=?",user.username(),row.id())==0,
                "Bạn đã gửi báo cáo đang chờ xử lý.");
        String id=UUID.randomUUID().toString();
        db.update("""
            INSERT INTO community_report(id,reporter,entry_id,version,reason,detail,open_key) VALUES (?,?,?,?,?,?,?)
            """,id,user.username(),row.id(),row.published(),input.reason(),detail,row.id());
        return new Report(id,"OPEN");
    }

    public Page<ReportView> reports(User staff,String state,int page,int size) {
        forbid(!"staff".equals(staff.role()));
        require(Set.of("OPEN","ACTIONED","DISMISSED").contains(state),"Trạng thái báo cáo không hợp lệ.");
        var records=db.queryForList("""
            SELECT r.id,r.version,r.reason,r.detail,r.status,r.resolution,r.entry_id,e.post_id
            FROM community_report r JOIN community_entry e ON e.id=r.entry_id WHERE r.status=? AND NOT e.deleted
            ORDER BY r.created_at DESC,r.id DESC
            """,state);
        var selected=page(records,page,size);
        return new Page<>(selected.items().stream().map(r->{
            Row row=find((String)r.get("entry_id"),r.get("post_id")!=null);
            return new ReportView((String)r.get("id"),(String)r.get("reason"),(String)r.get("detail"),
                (String)r.get("status"),(String)r.get("resolution"),view(staff,row,false,true,(Integer)r.get("version")));
        }).toList(),selected.total(),page,size);
    }

    public Report resolve(User staff,String id,Integer version,String action,String reason) {
        forbid(!"staff".equals(staff.role()));
        lock();
        var reports=db.queryForList("""
            SELECT r.status,r.version,e.author,e.id,e.post_id FROM community_report r
            JOIN community_entry e ON r.entry_id=e.id WHERE r.id=?
            """,id);
        if(reports.isEmpty()) throw missing();
        var data=reports.getFirst();
        forbid(staff.username().equals(data.get("author")));
        check("OPEN".equals(data.get("status")) && data.get("version").equals(version),"Báo cáo đã thay đổi.");
        reason=clean(reason);
        require(("ACTIONED".equals(action)||"DISMISSED".equals(action)) && !reason.isBlank() && reason.length()<=500,
            "Chọn cách xử lý và nhập lý do từ 1 đến 500 ký tự.");
        Row row=find((String)data.get("id"),data.get("post_id")!=null);
        if("ACTIONED".equals(action) && row.hidden()==null) visibility(staff,row,version,true,reason);
        db.update("""
            UPDATE community_report SET status=?,resolution=?,actor=?,open_key=NULL,resolved_at=CURRENT_TIMESTAMP WHERE id=?
            """,action,reason,staff.username(),id);
        log(staff,row,version,action,reason);
        return new Report(id,action);
    }
}
