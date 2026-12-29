package vn.smartlibrary.accounts;

import java.util.Locale;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class Accounts implements ApplicationRunner {
    public record User(String username, String role, String readerId) {}
    private record Credential(User user, String hash) {}

    private final JdbcTemplate jdbc;
    private final String admin;
    private final String password;
    private final String dummyHash = Passwords.hash("unused-fallback-password");

    public Accounts(JdbcTemplate jdbc, @Value("${LIBRARY_ADMIN_USERNAME:}") String admin,
                    @Value("${LIBRARY_ADMIN_PASSWORD:}") String password) {
        this.jdbc = jdbc;
        this.admin = admin;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (password.isEmpty()) return;
        String username = identifier(admin);
        validatePassword(password);
        jdbc.update("""
                INSERT INTO library_account (username, password_hash, role)
                VALUES (?, ?, 'staff') ON CONFLICT (username) DO NOTHING
                """, username, Passwords.hash(password));
    }

    public User authenticate(String username, String password) {
        if (username == null || username.length() > 80 || password == null || password.length() > 128) throw badLogin();
        var credentials = jdbc.query("SELECT * FROM library_account WHERE username = ?",
                (r, n) -> new Credential(new User(r.getString("username"), r.getString("role"), r.getString("reader_id")),
                        r.getString("password_hash")), username.strip().toUpperCase(Locale.ROOT));
        var credential = credentials.isEmpty() ? null : credentials.getFirst();
        boolean matches = Passwords.matches(password, credential == null ? dummyHash : credential.hash());
        if (!matches || credential == null) throw badLogin();
        return credential.user();
    }

    public void createReaderAccount(String id, String password) {
        validatePassword(password);
        jdbc.update("INSERT INTO library_account VALUES (?, ?, 'reader', ?)", id, Passwords.hash(password), id);
    }

    public static String identifier(String value) {
        String id = value == null ? "" : value.strip().toUpperCase(Locale.ROOT);
        if (!id.matches("[A-Z0-9_-]{1,40}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã phải có 1–40 ký tự chữ, số, gạch ngang hoặc gạch dưới.");
        return id;
    }

    private static void validatePassword(String password) {
        if (password == null || password.length() < 10 || password.length() > 128)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải dài từ 10 đến 128 ký tự.");
    }

    private static ResponseStatusException badLogin() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Mã tài khoản hoặc mật khẩu không đúng.");
    }

    public static User signedIn(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute("libraryUser") instanceof User user))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập.");
        return user;
    }

    public static User staff(HttpServletRequest request) {
        var user = signedIn(request);
        if (!user.role().equals("staff")) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chức năng dành cho thủ thư.");
        return user;
    }
}
