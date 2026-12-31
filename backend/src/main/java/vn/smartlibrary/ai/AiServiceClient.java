package vn.smartlibrary.ai;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Component
public class AiServiceClient {
    public record BookText(String id, String title, String author, String genre, String description) {}
    public record Ranking(List<String> bookIds, String method) {}
    public record Summary(String summary, String method) {}
    public record Embeddings(String model, List<float[]> vectors) {}
    public Embeddings embed(List<String> texts) {
        return post("/embed", java.util.Map.of("texts", texts), Embeddings.class);
    }
    private record Search(String query, List<BookText> candidates) {}
    private record Selection(BookText book) {}
    private record Preferences(List<BookText> seeds, List<BookText> candidates) {}
    private record Health(String status) {}

    private final RestClient client;

    public AiServiceClient(RestClient.Builder builder, @Value("${library.ai.base-url}") String baseUrl) {
        var transport = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(1))
                .build();
        var requests = new JdkClientHttpRequestFactory(transport);
        requests.setReadTimeout(Duration.ofSeconds(6));
        client = builder.baseUrl(baseUrl).requestFactory(requests).build();
    }

    public boolean isAvailable() {
        try {
            var health = client.get().uri("/internal/health").retrieve().body(Health.class);
            return health != null && "ok".equals(health.status());
        } catch (RestClientException error) {
            return false;
        }
    }

    public Ranking search(String query, List<BookText> candidates) {
        return post("/search", new Search(query, candidates), Ranking.class);
    }

    public Summary summarize(BookText book) {
        return post("/summary", new Selection(book), Summary.class);
    }

    public Ranking recommendations(List<BookText> seeds, List<BookText> candidates) {
        return post("/recommendations", new Preferences(seeds, candidates), Ranking.class);
    }

    private <T> T post(String path, Object input, Class<T> type) {
        try {
            var result = client.post().uri("/internal/discovery" + path).body(input).retrieve().body(type);
            if (result != null) return result;
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI tạm thời không phản hồi.", error);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI tạm thời không phản hồi.");
    }

    public record EditorInput(String task,String text,Integer version) {}
    public record Suggestions(Integer version,List<String> suggestions) {}

    public Suggestions edit(EditorInput input) {
        return post("/assistant",input,Suggestions.class);
    }
}
