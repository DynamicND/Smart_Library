package vn.smartlibrary.accounts;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    public record Login(String username, String password) {}
    private final Accounts accounts;

    public AuthController(Accounts accounts) { this.accounts = accounts; }

    @PostMapping(value = "/login", headers = "X-Library-Request")
    public Accounts.User login(@RequestBody Login login, HttpServletRequest request) {
        var user = accounts.authenticate(login.username(), login.password());
        var old = request.getSession(false);
        if (old != null) old.invalidate();
        request.getSession(true).setAttribute("libraryUser", user);
        return user;
    }

    @GetMapping("/session")
    public Accounts.User session(HttpServletRequest request) { return Accounts.signedIn(request); }

    @PostMapping(value = "/logout", headers = "X-Library-Request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null) session.invalidate();
    }
}
