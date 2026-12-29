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
    public record Preference(String alias, boolean showBadge) {}
    public record Rating(Double average, int count, Integer myStars, boolean canRate) {}
    public record BookTag(String id, String title, String author, boolean active, boolean verified, int availableCount,
                          List<String> shelves, Double average, int count, boolean saved) {}
    public record Page<T>(List<T> items, int total, int page, int size) {}
    public record Entry(String id, int version, String type, String author, boolean staff, boolean mine,
                        String status, String reason, String title, String body, String categoryId, List<String> hashtags,
                        boolean spoiler, boolean masked, boolean allowAiReuse, String parentId, String postId,
                        OffsetDateTime eventStart, OffsetDateTime eventEnd, String place, OffsetDateTime publishedAt,
                        List<BookTag> books, int likes, int helpful, int comments, boolean liked, boolean bookmarked,
                        boolean markedHelpful, boolean editing) {}
    private record Row(String id, String author, String kind, String post, String parent, Integer published, Integer working) {}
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
                rs.getString("parent_id"),rs.getObject("published",Integer.class),rs.getObject("working",Integer.class));
    }
    private Row find(String id, boolean comment) {
        var found = db.query("SELECT * FROM community_entry WHERE id=? AND NOT deleted",CommunityService::row,id);
        if (found.isEmpty() || (found.getFirst().post()!=null)!=comment) throw missing();
        return found.getFirst();
    }
    private Row visible(String id, boolean comment) {
        Row row=find(id,comment);
        if (row.published()==null) throw missing();
        if (comment) {
            visible(row.post(),false);
            if (row.parent()!=null && find(row.parent(),true).published()==null) throw missing();
        }
        return row;
    }
    private Row owned(User user, String id, boolean comment) {
        Row row=find(id,comment);
        if (!row.author().equals(user.username())) throw missing();
        if (comment) visible(row.post(),false);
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
        var profiles = db.query("SELECT alias,show_badge FROM community_profile WHERE username=?",
                (rs,i) -> new Preference(rs.getString(1),rs.getBoolean(2)),user.username());
        if (!profiles.isEmpty()) return profiles.getFirst();
        lock();
        profiles = db.query("SELECT alias,show_badge FROM community_profile WHERE username=?",
                (rs,i) -> new Preference(rs.getString(1),rs.getBoolean(2)),user.username());
        if (!profiles.isEmpty()) return profiles.getFirst();
        var generated = new Preference("Bạn đọc "+UUID.randomUUID().toString().substring(0,8),false);
        db.update("INSERT INTO community_profile(username,alias) VALUES (?,?)",user.username(),generated.alias());
        return generated;
    }
    public Preference preferences(User user, Preference input) {
        lock();
        String alias=clean(input.alias()).replaceAll("\\s+", " ");
        require(alias.length()>=2 && alias.length()<=40 && !alias.contains("@"),"Tên hiển thị cần từ 2 đến 40 ký tự.");
        require(count("SELECT count(*) FROM library_account WHERE username=UPPER(?)",alias)==0,
                "Hãy chọn tên hiển thị khác mã tài khoản.");
        preferences(user);
        db.update("UPDATE community_profile SET alias=?,show_badge=? WHERE username=?",alias,input.showBadge(),user.username());
        return new Preference(alias,input.showBadge());
    }
    public List<Map<String,Object>> categories() {
        return db.queryForList("SELECT id,name FROM community_category WHERE active ORDER BY name");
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
        check(!"PENDING".equals(status(row)),"Bản đang chờ duyệt. Hãy rút trước khi sửa.");
        if (!comment) require(row.kind().equals(input.type()),"Không thể đổi loại bài.");
        save(row,input,latest(row)+1);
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
        version(row,expected);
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
        db.update("INSERT INTO community_decision(entry_id,version,actor,action,reason) VALUES (?,?,?,?,?)",
                id,expected,staff.username(),action,reason);
        return view(staff,find(id,comment),true,true);
    }

    public void delete(User user,String id,boolean comment,int expected) {
        lock();
        Row row=owned(user,id,comment);
        version(row,expected);
        db.update("UPDATE community_entry SET deleted=true WHERE id=? OR parent_id=? OR post_id=?",id,id,id);
    }
    public void reuse(User user,String id,boolean comment,int version,boolean enabled) {
        lock();
        Row row=owned(user,id,comment);
        check(Objects.equals(row.published(),version) || Objects.equals(row.working(),version),"Phiên bản không còn hiệu lực.");
        db.update("UPDATE community_revision SET allow_ai=? WHERE entry_id=? AND version=?",enabled,id,version);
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
        if(!has(viewer,id,kind)) db.update("INSERT INTO community_interaction VALUES (?,?,?)",viewer.username(),id,kind);
    }
    private boolean has(User viewer,String id,String kind) {
        return count("SELECT count(*) FROM community_interaction WHERE username=? AND entry_id=? AND kind=?",viewer.username(),id,kind)>0;
    }
    private int interactions(String id,String kind) {
        return count("SELECT count(*) FROM community_interaction WHERE entry_id=? AND kind=?",id,kind);
    }

    private Entry view(User viewer,Row row,boolean working,boolean reveal) {
        int version=working?latest(row):row.published();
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
        boolean masked=revision.spoiler() && !reveal;
        List<BookTag> books=masked?List.of():revision.bookIds().stream().map(id -> tag(viewer,id,verifiedReader)).toList();
        int replies=masked?0:count("""
            SELECT count(*) FROM community_entry c WHERE c.post_id=? AND NOT c.deleted AND c.published IS NOT NULL
            AND (c.parent_id IS NULL OR EXISTS (SELECT 1 FROM community_entry p
                JOIN community_revision r ON r.entry_id=p.id AND r.version=p.published
                WHERE p.id=c.parent_id AND NOT p.deleted AND NOT r.spoiler))
            """,row.id());
        var time=db.queryForObject("SELECT published_at FROM community_revision WHERE entry_id=? AND version=?",
                (rs,n)->rs.getObject(1,OffsetDateTime.class),row.id(),version);
        String reason=working?db.queryForObject("SELECT reason FROM community_revision WHERE entry_id=? AND version=?",
                String.class,row.id(),version):null;
        return new Entry(row.id(),version,row.kind(),(String)author.get("alias"),"staff".equals(author.get("role")),mine,
                working?status(row):"PUBLISHED",reason,masked?null:revision.title(),masked?null:revision.body(),
                masked?null:revision.categoryId(),masked?List.of():revision.hashtags(),revision.spoiler(),masked,
                mine && revision.allowAiReuse(),row.parent(),row.post(),masked?null:revision.eventStart(),
                masked?null:revision.eventEnd(),masked?null:revision.place(),time,books,
                interactions(row.id(),"like"),interactions(row.id(),"helpful"),replies,has(viewer,row.id(),"like"),
                has(viewer,row.id(),"bookmark"),has(viewer,row.id(),"helpful"),mine && row.working()!=null);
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
        var rows=db.query("""
            SELECT e.* FROM community_entry e JOIN community_revision r ON r.entry_id=e.id AND r.version=e.published
            WHERE e.post_id IS NULL AND NOT e.deleted ORDER BY r.published_at DESC,e.id DESC
            """,CommunityService::row);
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
            SELECT e.* FROM community_entry e WHERE e.post_id=? AND NOT e.deleted AND e.published IS NOT NULL
            AND (e.parent_id IS NULL OR EXISTS (SELECT 1 FROM community_entry p WHERE p.id=e.parent_id AND NOT p.deleted))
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
        boolean queue=scope.equals("queue");
        if(queue) forbid(!"staff".equals(viewer.role()));
        String clause=switch(scope) {
            case "posts" -> "e.author=? AND e.post_id IS NULL";
            case "comments" -> "e.author=? AND e.post_id IS NOT NULL";
            case "bookmarks" -> "e.published IS NOT NULL AND EXISTS (SELECT 1 FROM community_interaction i WHERE i.entry_id=e.id AND i.username=? AND i.kind='bookmark')";
            case "queue" -> "EXISTS (SELECT 1 FROM community_revision r WHERE r.entry_id=e.id AND r.version=e.working AND r.status='PENDING')";
            default -> throw missing();
        };
        var rows=db.query("""
            SELECT e.* FROM community_entry e WHERE NOT e.deleted AND
            """+clause+" ORDER BY e.created_at DESC,e.id DESC",CommunityService::row,
                queue?new Object[]{}:new Object[]{viewer.username()});
        var selected=page(rows,page,size);
        var result=selected.items().stream().map(row->view(viewer,row,!scope.equals("bookmarks"),!scope.equals("bookmarks"))).toList();
        return new Page<>(result,selected.total(),page,size);
    }
}
