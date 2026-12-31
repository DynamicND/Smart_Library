package vn.smartlibrary.circulation;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.ai.AiServiceClient;
import vn.smartlibrary.ai.DiscoveryController;
import vn.smartlibrary.ai.DiscoveryController.SearchInput;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

class DiscoveryBoundaryTest extends LibraryFixture {
    private HttpServer server;
    private DiscoveryController discovery;
    private final MockHttpServletRequest request = new MockHttpServletRequest();
    private final AtomicInteger calls = new AtomicInteger();
    private volatile int status = 200;
    private volatile String body = "{}";
    private volatile String payload;

    @BeforeEach
    void connect() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/internal/discovery/", exchange -> {
            try (exchange) {
                calls.incrementAndGet();
                payload = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                var response = body.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(status, response.length);
                exchange.getResponseBody().write(response);
            }
        });
        server.start();
        var ai = new AiServiceClient(RestClient.builder(), "http://127.0.0.1:" + server.getAddress().getPort());
        var index = new vn.smartlibrary.ai.DiscoveryIndex(jdbc) {
            @Override public AiServiceClient.Ranking search(String query, java.util.List<AiServiceClient.BookText> books,
                    AiServiceClient service, java.util.function.BooleanSupplier permit) {
                if (!permit.getAsBoolean()) throw new IllegalArgumentException("AI request limit");
                return service.search(query, books);
            }
            @Override public java.util.Optional<String> summary(AiServiceClient.BookText book) {
                return java.util.Optional.empty();
            }
        };
        discovery = new DiscoveryController(library, ai, index);
        request.getSession().setAttribute("libraryUser", READER);
    }

    @AfterEach
    void stop() {
        if (server != null) server.stop(0);
    }

    private void rejects(int code, Runnable task) {
        var error = assertThrows(ResponseStatusException.class, task::run);
        assertThat(error.getStatusCode().value()).isEqualTo(code);
    }

    @Test
    void responseCannotInjectUnknownOrDuplicateTitles() {
        body = """
                {"bookIds":["UNKNOWN","B1",null,"B1"],"method":"embedding"}
                """;
        var result = discovery.search(new SearchInput("phiêu lưu", "", ""), request);
        assertThat(result.bookIds()).containsExactly("B1");
        assertThat(payload).contains("B1").doesNotContain("readerId", "R1", "C1", "STAFF");
    }

    @Test
    void availableFilterExcludesBusyCopyBeforeCallingAi() {
        borrow("R2", "C1");
        var result = discovery.search(new SearchInput("phiêu lưu", "", "available"), request);
        assertThat(result.bookIds()).isEmpty();
        assertThat(calls.get()).isZero();
    }

    @Test
    void optOutDoesNotSendHistory() {
        borrow("R1", "C1");
        var result = discovery.recommendations(request);
        assertThat(result.getBody().status()).isEqualTo("disabled");
        assertThat(result.getHeaders().getCacheControl()).contains("no-store");
        assertThat(calls.get()).isZero();
    }

    @Test
    void staffCannotObtainPersonalRecommendations() {
        request.getSession().setAttribute("libraryUser", STAFF);
        rejects(403, () -> discovery.recommendations(request));
        assertThat(calls.get()).isZero();
    }

    @Test
    void retiredBookCannotBeSummarized() {
        library.retire("B1");
        rejects(404, () -> discovery.summary("B1", request));
        assertThat(calls.get()).isZero();
    }

    @Test
    void invalidSearchNeverLeavesBackend() {
        for (String query : new String[]{"  ", "a".repeat(301)}) {
            rejects(400, () -> discovery.search(new SearchInput(query, "", ""), request));
        }
        rejects(400, () -> discovery.search(new SearchInput("test", "", "invalid"), request));
        assertThat(calls.get()).isZero();
    }

    @Test
    void malformedAiResponseDoesNotPreventRecovery() {
        body = "{bad json";
        assertThat(discovery.summary("B1", request).summary()).isEqualTo("Phiêu lưu");
        body = """
                {"summary":"Phiêu lưu"}
                """;
        assertThat(discovery.summary("B1", request).summary()).isEqualTo("Phiêu lưu");
        assertThat(calls.get()).isEqualTo(2);
    }

    @Test
    void aiOutageDoesNotBlockBorrowOrReturn() {
        status = 503;
        assertThat(discovery.search(new SearchInput("Dế Mèn", "", ""), request).bookIds()).containsExactly("B1");
        borrow("R1", "C1");
        library.receive(new LibraryService.ReturnInput("C1", loan().id(), "Tốt"), STAFF);
        assertThat(loan().returned()).isEqualTo(today);
        assertThat(events("RETURN")).isOne();
    }

    @Test void oneReturnedTitleAndAnOpenLoanDoNotQualifyForPersonalization() {
        library.setPreference(READER,true);
        borrow("R1","C1");
        library.receive(new LibraryService.ReturnInput("C1", loan().id(), "Tốt"), STAFF);
        var second = library.saveBook(null,new LibraryService.BookInput("B","A",null,"G","D"));
        library.addCopy(second,new LibraryService.CopyInput("C2","A"));
        borrow("R1","C2");
        var result = discovery.recommendations(request).getBody();
        assertThat(result.status()).isEqualTo("no_history");
        assertThat(result.bookIds()).isEmpty();
        assertThat(calls.get()).isZero();
    }

    @Test void publicPopularityUsesOnlyTitlesWithAvailableCopies() {
        borrow("R2","C1");
        library.addCopy("B1",new LibraryService.CopyInput("C2","A"));
        assertThat(discovery.recommendations(request).getBody().bookIds()).containsExactly("B1");
        assertThat(calls.get()).isZero();
        jdbc.update("UPDATE library_loan SET start_date=?",today.minusDays(30));
        assertThat(discovery.recommendations(request).getBody().bookIds()).isEmpty();
    }

    @Test void queryLimitIsSharedAcrossAiCalls() {
        body = """
                {"bookIds":["B1"],"method":"embedding"}
                """;
        for (int i=0;i<10;i++) discovery.search(new SearchInput("test"+i,"",""),request);
        assertThat(discovery.summary("B1",request).summary()).isEqualTo("Phiêu lưu");
        assertThat(calls.get()).isEqualTo(10);
    }

    @Test void malformedRankingUsesFilteredKeywordResults() {
        body = "{}";
        var result = discovery.search(new SearchInput("de men","Truyện","available"),request);
        assertThat(result.bookIds()).containsExactly("B1");
        assertThat(result.method()).isEqualTo("lexical");
    }

    @Test void inventedSummaryCannotReplaceCatalogDescription() {
        body = """
                {"summary":"Nội dung mới. Câu thứ hai. Câu thứ ba.","method":"llm"}
                """;
        assertThat(discovery.summary("B1",request).summary()).isEqualTo("Phiêu lưu");
    }

    @Test void assistantRedactsPrivateDataAndRejectsStaleResponses() {
        var input=new vn.smartlibrary.ai.AiServiceClient.EditorInput("TITLE","Mẫu R1, 0987654321 và abc@example.org",2);
        body="{\"version\":1,\"suggestions\":[\"Bản cũ\"]}";
        rejects(503,()->discovery.assistant(request,input));
        assertThat(payload).doesNotContain("R1","0987654321","abc@example.org");
        body="{\"version\":2,\"suggestions\":[\"Bản mới\"]}";
        assertThat(discovery.assistant(request,input).getBody().suggestions()).containsExactly("Bản mới");
        body="{\"version\":2,\"suggestions\":[\"<b>HTML</b>\"]}";
        rejects(503,()->discovery.assistant(request,input));
        status=503;
        rejects(503,()->discovery.assistant(request,input));
    }
}
