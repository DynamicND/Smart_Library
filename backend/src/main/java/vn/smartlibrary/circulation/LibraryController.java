package vn.smartlibrary.circulation;

import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import vn.smartlibrary.accounts.Accounts;
import vn.smartlibrary.circulation.LibraryService.*;

@RestController
@RequestMapping("/api/library")
public class LibraryController {
    private final LibraryService library;
    public LibraryController(LibraryService library) { this.library = library; }

    @GetMapping
    public Snapshot snapshot(HttpServletRequest request) { return library.snapshot(Accounts.signedIn(request)); }

    @PostMapping(value="/books", headers="X-Library-Request")
    public Map<String, String> addBook(@RequestBody BookInput input, HttpServletRequest request) {
        Accounts.staff(request);
        return Map.of("id", library.saveBook(null, input));
    }
    @PutMapping(value="/books/{id}", headers="X-Library-Request")
    public void editBook(@PathVariable String id, @RequestBody BookInput input, HttpServletRequest request) {
        Accounts.staff(request);
        library.saveBook(id, input);
    }
    @PostMapping(value="/books/{id}/retire", headers="X-Library-Request")
    public void retire(@PathVariable String id, HttpServletRequest request) {
        Accounts.staff(request);
        library.retire(id);
    }
    @PostMapping(value="/books/{id}/copies", headers="X-Library-Request")
    public void copy(@PathVariable String id, @RequestBody CopyInput input, HttpServletRequest request) {
        Accounts.staff(request);
        library.addCopy(id, input);
    }
    @PostMapping(value="/readers", headers="X-Library-Request")
    public Map<String, String> addReader(@RequestBody ReaderInput input, HttpServletRequest request) {
        Accounts.staff(request);
        return Map.of("id", library.saveReader(null, input));
    }
    @PutMapping(value="/readers/{id}", headers="X-Library-Request")
    public void editReader(@PathVariable String id, @RequestBody ReaderInput input, HttpServletRequest request) {
        Accounts.staff(request);
        library.saveReader(id, input);
    }
    @PutMapping(value="/readers/{id}/lock", headers="X-Library-Request")
    public void lock(@PathVariable String id, @RequestBody CardLock input, HttpServletRequest request) {
        library.setLock(id, input.locked(), Accounts.staff(request));
    }
    @PutMapping(value="/preference", headers="X-Library-Request")
    public void preference(@RequestBody Preference input, HttpServletRequest request) {
        library.setPreference(Accounts.signedIn(request), input.enabled());
    }
    @PostMapping(value="/loans/borrow", headers="X-Library-Request")
    public void borrow(@RequestBody BorrowInput input, HttpServletRequest request) {
        library.borrow(input, Accounts.staff(request));
    }
    @PostMapping(value="/loans/return", headers="X-Library-Request")
    public void receive(@RequestBody ReturnInput input, HttpServletRequest request) {
        library.receive(input, Accounts.staff(request));
    }
    @PostMapping(value="/loans/{id}/renew", headers="X-Library-Request")
    public void renew(@PathVariable String id, HttpServletRequest request) {
        library.renew(id, Accounts.staff(request));
    }
    @GetMapping("/catalog")
    public CatalogPage catalog(@RequestParam(defaultValue="") String q, @RequestParam(defaultValue="") String genre,
            @RequestParam(defaultValue="") String availability, @RequestParam(defaultValue="1") int page,
            @RequestParam(defaultValue="12") int size, HttpServletRequest request) {
        return library.catalog(Accounts.signedIn(request),q,genre,availability,page,size);
    }

    @GetMapping("/me")
    public Reader profile(HttpServletRequest request) { return library.profile(Accounts.signedIn(request)); }

    @GetMapping("/me/reminders")
    public java.util.List<Reminder> reminders(HttpServletRequest request) {
        return library.reminders(Accounts.signedIn(request));
    }

    @PutMapping(value="/me/reminders/{id}/read",headers="X-Library-Request")
    public void read(@PathVariable long id, HttpServletRequest request) {
        library.markRead(Accounts.signedIn(request),id);
    }

    @PostMapping(value="/copies/{barcode}/retire",headers="X-Library-Request")
    public void retireCopy(@PathVariable String barcode, HttpServletRequest request) {
        library.retireCopy(barcode,Accounts.staff(request));
    }
}
