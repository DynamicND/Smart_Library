package vn.smartlibrary.ai;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.accounts.Accounts;
import vn.smartlibrary.ai.AiServiceClient.BookText;
import vn.smartlibrary.ai.AiServiceClient.Ranking;
import vn.smartlibrary.circulation.LibraryService;
import vn.smartlibrary.circulation.LibraryService.Book;
import vn.smartlibrary.circulation.LibraryService.Copy;
import vn.smartlibrary.circulation.LibraryService.Loan;


@RestController
@RequestMapping("/api")
public class DiscoveryController {
    public record SearchInput(String query, String genre, String availability) {}
    public record SummaryResult(String summary, String source) {}
    public record RecommendationsResult(List<String> bookIds, String method, String status, Map<String,String> reasons) {}

    private final LibraryService library;
    private final AiServiceClient ai;

    private final DiscoveryIndex index;
    private final Map<String,java.util.ArrayDeque<Long>> requests = new java.util.concurrent.ConcurrentHashMap<>();

    public DiscoveryController(LibraryService library, AiServiceClient ai, DiscoveryIndex index) {
        this.library = library;
        this.ai = ai;
        this.index = index;
    }

    private boolean allowed(String username) {
        var times = requests.computeIfAbsent(username, key -> new java.util.ArrayDeque<>());
        synchronized (times) {
            long now = System.nanoTime();
            while (!times.isEmpty() && now - times.peekFirst() >= 60_000_000_000L) times.removeFirst();
            if (times.size() >= 10) return false;
            times.addLast(now);
            return true;
        }
    }

    private static String normalized(String input) {
        return java.text.Normalizer.normalize(input.toLowerCase(java.util.Locale.ROOT),java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replace('đ','d').strip().replaceAll("\\s+", " ");
    }

    private static Ranking keyword(String query, List<BookText> candidates) {
        String key = normalized(query);
        return new Ranking(candidates.stream()
                .filter(b -> normalized(b.title()+" "+b.author()+" "+b.description()).contains(key))
                .map(BookText::id).limit(5).toList(),"lexical");
    }
    @PostMapping(value = "/ai/search", headers = "X-Library-Request")
    public Ranking search(@RequestBody SearchInput input, HttpServletRequest request) {
        var user = Accounts.signedIn(request);
        String query = input.query() == null ? "" : input.query().strip();
        if (query.isEmpty() || query.length() > 300) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nhập mô tả từ 1 đến 300 ký tự.");
        }
        String genre = Objects.toString(input.genre(), "");
        String availability = Objects.toString(input.availability(), "");
        if (!Set.of("", "available", "empty").contains(availability) || genre.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bộ lọc danh mục không hợp lệ.");
        }
        var db = library.snapshot(user);
        var available = availableBooks(db);
        var candidates = db.books().stream().filter(Book::active)
                .filter(book -> genre.isEmpty() || genre.equals(book.genre()))
                .filter(book -> availability.isEmpty() || available.contains(book.id()) == availability.equals("available"))
                .map(DiscoveryController::text).toList();
        if (candidates.isEmpty()) return new Ranking(List.of(), "none");
        try {
            var result = index.search(query,candidates,ai,() -> allowed(user.username()));
            if (result.bookIds()==null || !"embedding".equals(result.method())) return keyword(query,candidates);
            return scoped(result,candidates,5);
        } catch (org.springframework.dao.DataAccessException | ResponseStatusException | IllegalArgumentException failure) {
            return keyword(query,candidates);
        }
    }

    @GetMapping("/ai/books/{id}/summary")
    public SummaryResult summary(@PathVariable String id, HttpServletRequest request) {
        var user = Accounts.signedIn(request);
        var book = library.snapshot(user).books().stream()
                .filter(item -> item.active() && item.id().equals(id))
                .findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy sách."));
        if (book.description().isBlank()) return new SummaryResult("", "");
        var source = text(book);
        var fallback = new SummaryResult(book.description(),"Mô tả sách trong danh mục");
        try {
            var cached = index.summary(source);
            if (cached.isPresent()) return new SummaryResult(cached.get(),"AI · Mô tả sách trong danh mục");
            if (!allowed(user.username())) return fallback;
            var result = ai.summarize(source);
            if (result.summary()==null || result.summary().isBlank() || result.summary().length()>2400) return fallback;
            if ("llm".equals(result.method())) {
                String[] sentences = result.summary().split("(?<=[.!?…])\\s+");
                String normalizedSource = book.description().strip().replaceAll("\\s+", " ");
                if (sentences.length<3 || sentences.length>5 ||
                    java.util.Arrays.stream(sentences).anyMatch(sentence -> !normalizedSource.contains(sentence)))
                    return fallback;
                index.storeSummary(source,result.summary());
                return new SummaryResult(result.summary(),"AI · Mô tả sách trong danh mục");
            }
            return new SummaryResult(result.summary(),"Trích từ mô tả sách trong danh mục");
        } catch (org.springframework.dao.DataAccessException | ResponseStatusException failure) {
            return fallback;
        }
    }

    @GetMapping("/ai/recommendations")
    public ResponseEntity<RecommendationsResult> recommendations(HttpServletRequest request) {
        var user = Accounts.signedIn(request);
        if (!"reader".equals(user.role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Gợi ý cá nhân dành cho tài khoản độc giả.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(recommend(user));
    }

    private RecommendationsResult recommend(Accounts.User user) {
        if (!library.profile(user).personalized()) return popular("disabled",Set.of());
        var db = library.snapshot(user);
        var books = db.books().stream().collect(Collectors.toMap(Book::id, Function.identity()));
        var byCopy = db.copies().stream().collect(Collectors.toMap(Copy::barcode, Copy::bookId));
        var seen = db.loans().stream().map(loan -> byCopy.get(loan.copy())).collect(Collectors.toSet());
        var seeds = db.loans().stream().filter(loan -> loan.returned()!=null)
                .sorted(Comparator.comparing(Loan::returned).reversed().thenComparing(Loan::id))
                .map(loan -> byCopy.get(loan.copy())).distinct().map(books::get)
                .filter(Objects::nonNull).limit(10).map(DiscoveryController::text).toList();
        if (seeds.size()<2) return popular("no_history",seen);
        var available = availableBooks(db);
        var candidates = db.books().stream().filter(Book::active)
                .filter(book -> available.contains(book.id()) && !seen.contains(book.id()))
                .map(DiscoveryController::text).toList();
        if (candidates.isEmpty() || !allowed(user.username())) return popular("no_match",seen);
        try {
            var result = scoped(ai.recommendations(seeds, candidates), candidates, 5);
            if (!"embedding".equals(result.method()) || result.bookIds().isEmpty()) return popular("no_match",seen);
            var reasons = new java.util.HashMap<String,String>();
            for (String id : result.bookIds()) {
                var book = books.get(id);
                boolean genre = seeds.stream().anyMatch(seed -> seed.genre().equals(book.genre()));
                reasons.put(id,genre ? "Cùng thể loại "+book.genre()+" với sách bạn đã trả"
                        : "Nội dung gần với sách bạn đã trả · "+book.genre());
            }
            return new RecommendationsResult(result.bookIds(),result.method(),"ready",reasons);
        } catch (ResponseStatusException failure) {
            return popular("no_match",seen);
        }
    }

    private RecommendationsResult popular(String status, Set<String> excluded) {
        return new RecommendationsResult(library.popular(excluded),"none",status,Map.of());
    }

    private static Set<String> availableBooks(LibraryService.Snapshot db) {
        return db.copies().stream().filter(copy -> !copy.retired() && !copy.borrowed() && "Tốt".equals(copy.condition()))
                .map(Copy::bookId).collect(Collectors.toSet());
    }

    private static BookText text(Book book) {
        return new BookText(book.id(), book.title(), book.author(), book.genre(), book.description());
    }

    private static Ranking scoped(Ranking result, List<BookText> candidates, int limit) {
        var allowed = candidates.stream().map(BookText::id).collect(Collectors.toSet());
        var ids = result.bookIds() == null ? Stream.<String>empty() : result.bookIds().stream();
        String method = "embedding".equals(result.method()) ? "embedding" : "lexical";
        return new Ranking(ids.filter(Objects::nonNull).filter(allowed::contains).distinct().limit(limit).toList(), method);
    }


    @PostMapping(value="/community/assistant",headers="X-Library-Request")
    public ResponseEntity<AiServiceClient.Suggestions> assistant(HttpServletRequest request,
            @RequestBody AiServiceClient.EditorInput input) {
        var user=Accounts.signedIn(request);
        var limits=Map.of("TITLE",3,"HASHTAGS",5,"SPELLING",1,"EXCERPT",1);
        var sizes=Map.of("TITLE",150,"HASHTAGS",30,"SPELLING",20000,"EXCERPT",300);
        String task=Objects.toString(input.task(),"");
        String text=Objects.toString(input.text(),"").strip();
        if(!limits.containsKey(task) || input.version()==null || input.version()<0 || text.isBlank() || text.length()>20000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Kiểm tra tác vụ và nội dung bản thảo.");
        if(!allowed(user.username())) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Hãy thử lại sau tối đa 60 giây.");
        text=text.replaceAll("(?i)[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}|(?<!\\w)\\+?\\d(?:[ .-]?\\d){8,}(?!\\w)","[đã ẩn]");
        for(String key:List.of(user.username(),Objects.toString(user.readerId(),""))) {
            if(!key.isBlank()) text=text.replaceAll("(?iu)\\b"+java.util.regex.Pattern.quote(key)+"\\b","[đã ẩn]");
        }
        var result=ai.edit(new AiServiceClient.EditorInput(task,text,input.version()));
        var suggestions=result.suggestions();
        if(!input.version().equals(result.version()) || suggestions==null || suggestions.isEmpty() ||
                suggestions.size()>limits.get(task) || suggestions.stream().anyMatch(s->s==null || s.isBlank() ||
                s.length()>sizes.get(task) || s.contains("<") || s.contains(">") ||
                ("HASHTAGS".equals(task) && !s.matches("[\\p{L}\\p{N}_]{2,30}"))))
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Đề xuất không hợp lệ. Hãy thử lại.");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }
}
