package vn.smartlibrary.community;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.accounts.Accounts;
import vn.smartlibrary.community.CommunityService.*;

@RestController
@RequestMapping("/api/community")
public class CommunityController {
    private final CommunityService service;
    public CommunityController(CommunityService service) { this.service=service; }
    public record Version(Integer version) {}
    public record Decision(Integer version,String action,String reason,boolean spoiler) {}
    public record Toggle(Boolean enabled,Integer version) {}
    public record Stars(com.fasterxml.jackson.databind.JsonNode stars) {}

    private boolean comment(String kind) {
        if(!kind.equals("post") && !kind.equals("comment")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return kind.equals("comment");
    }
    private boolean enabled(Toggle input) {
        if(input.enabled()==null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Thiếu trạng thái.");
        return input.enabled();
    }
    @GetMapping("/categories")
    public Object categories(HttpServletRequest request) {
        Accounts.signedIn(request);
        return service.categories();
    }
    @GetMapping("/me/preferences")
    public Preference preferences(HttpServletRequest request) {
        return service.preferences(Accounts.signedIn(request));
    }
    @PutMapping(value="/me/preferences",headers="X-Library-Request")
    public Preference preferences(HttpServletRequest request,@RequestBody Preference input) {
        return service.preferences(Accounts.signedIn(request),input);
    }
    @GetMapping("/posts")
    public Page<Entry> posts(HttpServletRequest request,@RequestParam(defaultValue="") String q,
        @RequestParam(defaultValue="") String type,@RequestParam(defaultValue="") String categoryId,
        @RequestParam(defaultValue="") String bookId,@RequestParam(defaultValue="1") int page,
        @RequestParam(defaultValue="10") int size,@RequestParam(defaultValue="false") boolean featured) {
        return service.posts(Accounts.signedIn(request),q,type,categoryId,bookId,page,size,featured);
    }
    @GetMapping("/me/{scope:posts|comments|bookmarks}")
    public Page<Entry> personal(HttpServletRequest request,@PathVariable String scope,
        @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int size) {
        return service.personal(Accounts.signedIn(request),scope,page,size);
    }
    @GetMapping("/moderation/queue")
    public Page<Entry> queue(HttpServletRequest request,@RequestParam(defaultValue="1") int page,
        @RequestParam(defaultValue="10") int size,@RequestParam(defaultValue="PENDING") String status,
        @RequestParam(defaultValue="") String kind) {
        return service.queue(Accounts.staff(request),status,kind,page,size);
    }
    @GetMapping("/posts/{id}")
    public Entry post(HttpServletRequest request,@PathVariable String id) {
        return service.entry(Accounts.signedIn(request),id,false,false,false);
    }
    @GetMapping("/{kind:posts|comments}/{id}/reveal")
    public Entry reveal(HttpServletRequest request,@PathVariable String id,@PathVariable String kind) {
        return service.entry(Accounts.signedIn(request),id,kind.equals("comments"),true,false);
    }
    @GetMapping("/me/{kind:posts|comments}/{id}")
    public Entry own(HttpServletRequest request,@PathVariable String id,@PathVariable String kind) {
        return service.entry(Accounts.signedIn(request),id,kind.equals("comments"),true,true);
    }
    @GetMapping("/posts/{id}/comments")
    public Page<Entry> comments(HttpServletRequest request,@PathVariable String id,@RequestParam(defaultValue="false") boolean reveal,
        @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int size) {
        return service.comments(Accounts.signedIn(request),id,page,size,reveal);
    }
    @PostMapping(value="/posts",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.CREATED)
    public Entry create(HttpServletRequest request,@RequestBody Input input) {
        return service.create(Accounts.signedIn(request),input,null);
    }
    @PostMapping(value="/posts/{id}/comments",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.CREATED)
    public Entry comment(HttpServletRequest request,@PathVariable String id,@RequestBody Input input) {
        return service.create(Accounts.signedIn(request),input,id);
    }
    @PutMapping(value="/{kind:posts|comments}/{id}",headers="X-Library-Request")
    public Entry edit(HttpServletRequest request,@PathVariable String id,@PathVariable String kind,@RequestBody Input input) {
        return service.edit(Accounts.signedIn(request),id,kind.equals("comments"),input);
    }
    @DeleteMapping(value="/{kind:posts|comments}/{id}",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(HttpServletRequest request,@PathVariable String id,@PathVariable String kind,@RequestParam int version) {
        service.delete(Accounts.signedIn(request),id,kind.equals("comments"),version);
    }
    @PostMapping(value="/posts/{id}/{action:submit|withdraw}",headers="X-Library-Request")
    public Entry submit(HttpServletRequest request,@PathVariable String id,@PathVariable String action,@RequestBody Version input) {
        return service.submit(Accounts.signedIn(request),id,input.version(),action.equals("withdraw"));
    }
    @PostMapping(value="/moderation/{kind}/{id}/decision",headers="X-Library-Request")
    public Object decide(HttpServletRequest request,@PathVariable String id,@PathVariable String kind,@RequestBody Decision input) {
        if("report".equals(kind)) return service.resolve(Accounts.staff(request),id,input.version(),input.action(),input.reason());
        return service.decide(Accounts.staff(request),id,comment(kind),input.version(),input.action(),input.reason(),input.spoiler());
    }
    @PutMapping(value="/{kind:posts|comments}/{id}/{action:like|bookmark|helpful}",headers="X-Library-Request")
    public void interact(HttpServletRequest request,@PathVariable String id,@PathVariable String kind,
                         @PathVariable String action,@RequestBody Toggle input) {
        service.interact(Accounts.signedIn(request),id,kind.equals("comments"),action,enabled(input));
    }
    @PutMapping(value="/{kind:posts|comments}/{id}/ai-reuse",headers="X-Library-Request")
    public void reuse(HttpServletRequest request,@PathVariable String id,@PathVariable String kind,@RequestBody Toggle input) {
        if(input.version()==null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        service.reuse(Accounts.signedIn(request),id,kind.equals("comments"),input.version(),enabled(input));
    }
    @GetMapping("/me/wishlist")
    public Page<BookTag> wishlist(HttpServletRequest request,@RequestParam(defaultValue="1") int page,
                                  @RequestParam(defaultValue="10") int size) {
        return service.wishlist(Accounts.signedIn(request),page,size);
    }
    @PutMapping(value="/books/{id}/wishlist",headers="X-Library-Request")
    public void wish(HttpServletRequest request,@PathVariable String id,@RequestBody Toggle input) {
        service.wishlist(Accounts.signedIn(request),id,enabled(input));
    }
    @GetMapping("/books/{id}/rating")
    public Rating rating(HttpServletRequest request,@PathVariable String id) {
        return service.rating(Accounts.signedIn(request),id);
    }
    @PutMapping(value="/books/{id}/rating",headers="X-Library-Request")
    public Rating rate(HttpServletRequest request,@PathVariable String id,@RequestBody Stars input) {
        var user=Accounts.signedIn(request);
        return service.rate(user,id,input.stars()!=null && input.stars().isInt()?input.stars().asInt():null);
    }
    @DeleteMapping(value="/books/{id}/rating",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRating(HttpServletRequest request,@PathVariable String id) {
        service.removeRating(Accounts.signedIn(request),id);
    }

    @PostMapping(value="/categories",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.CREATED)
    public void category(HttpServletRequest request,@RequestBody Category input) {
        service.category(Accounts.staff(request),null,input);
    }
    @PutMapping(value="/categories/{id}",headers="X-Library-Request")
    public void category(HttpServletRequest request,@PathVariable String id,@RequestBody Category input) {
        service.category(Accounts.staff(request),id,input);
    }
    @PutMapping(value="/posts/{id}/featured",headers="X-Library-Request")
    public void feature(HttpServletRequest request,@PathVariable String id,@RequestBody Toggle input) {
        service.feature(Accounts.staff(request),id,enabled(input));
    }
    @PutMapping(value="/posts/{id}/read",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(HttpServletRequest request,@PathVariable String id) {
        service.read(Accounts.signedIn(request),id);
    }
    @PostMapping(value="/reports",headers="X-Library-Request")
    @ResponseStatus(HttpStatus.CREATED)
    public Report report(HttpServletRequest request,@RequestBody ReportInput input) {
        return service.report(Accounts.signedIn(request),input);
    }
    @GetMapping("/moderation/reports")
    public Page<ReportView> reports(HttpServletRequest request,@RequestParam(defaultValue="OPEN") String status,
        @RequestParam(defaultValue="1") int page,@RequestParam(defaultValue="10") int size) {
        return service.reports(Accounts.staff(request),status,page,size);
    }
    @GetMapping("/moderation/{kind}/{id}")
    public Moderation moderation(HttpServletRequest request,@PathVariable String kind,@PathVariable String id) {
        return service.moderation(Accounts.staff(request),id,comment(kind));
    }
}
