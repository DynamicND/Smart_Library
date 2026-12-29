package vn.smartlibrary.system;

import java.util.Map;

import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.smartlibrary.ai.AiServiceClient;

@RestController
@RequestMapping("/api")
public class SystemController {
    private final JdbcTemplate jdbc;
    private final AiServiceClient ai;

    public SystemController(JdbcTemplate jdbc, AiServiceClient ai) {
        this.jdbc = jdbc;
        this.ai = ai;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }

    @GetMapping("/ready")
    public ResponseEntity<Map<String, String>> ready() {
        try {
            Boolean available = jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'vector')",
                    Boolean.class);
            if (!Boolean.TRUE.equals(available)) {
                return ResponseEntity.status(503).body(Map.of("detail", "pgvector is not initialized"));
            }
        } catch (DataAccessException error) {
            return ResponseEntity.status(503).body(Map.of("detail", "Database is unavailable"));
        }
        return ResponseEntity.ok(Map.of("status", "ready"));
    }

    @GetMapping("/ai/status")
    public ResponseEntity<Map<String, String>> aiStatus() {
        if (ai.isAvailable()) {
            return ResponseEntity.ok(Map.of("status", "ok"));
        }
        return ResponseEntity.status(503).body(Map.of("status", "unavailable"));
    }
}
