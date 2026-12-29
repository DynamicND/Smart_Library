package vn.smartlibrary.system;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.client.RestClient;
import vn.smartlibrary.ai.AiServiceClient;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SystemControllerTest {
    private HttpServer aiServer;
    private volatile int aiStatus;
    private volatile String aiBody;
    private JdbcTemplate jdbc;
    private MockMvc http;

    @BeforeEach
    void startAiServer() throws IOException {
        aiStatus = 200;
        aiBody = "{\"status\":\"ok\"}";
        aiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        aiServer.createContext("/internal/health", exchange -> {
            byte[] body = aiBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(aiStatus, body.length);
            try (var stream = exchange.getResponseBody()) {
                stream.write(body);
            }
        });
        aiServer.start();

        jdbc = mock(JdbcTemplate.class);
        var ai = new AiServiceClient(RestClient.builder(), "http://127.0.0.1:" + aiServer.getAddress().getPort());
        http = MockMvcBuilders.standaloneSetup(new SystemController(jdbc, ai)).build();
    }

    @AfterEach
    void stopAiServer() {
        if (aiServer != null) {
            aiServer.stop(0);
        }
    }

    @Test
    void fastApiHeartbeatIsExposedThroughJava() throws Exception {
        http.perform(get("/api/ai/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void aiFailureKeepsCoreApiReady() throws Exception {
        aiStatus = 503;
        when(jdbc.queryForObject(anyString(), eq(Boolean.class))).thenReturn(true);

        http.perform(get("/api/ai/status"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value("unavailable"));
        http.perform(get("/api/ready"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ready"));
        http.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void databaseFailureIsReportedByReadinessOnly() throws Exception {
        when(jdbc.queryForObject(anyString(), eq(Boolean.class)))
                .thenThrow(new DataAccessResourceFailureException("private connection detail"));

        http.perform(get("/api/ready"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.detail").value("Database is unavailable"));
        http.perform(get("/api/health")).andExpect(status().isOk());
    }

    @Test
    void missingVectorExtensionIsNotReady() throws Exception {
        when(jdbc.queryForObject(anyString(), eq(Boolean.class))).thenReturn(false);
        http.perform(get("/api/ready"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.detail").value("pgvector is not initialized"));
    }
}
