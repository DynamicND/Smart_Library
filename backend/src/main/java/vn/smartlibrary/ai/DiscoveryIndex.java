package vn.smartlibrary.ai;

import java.util.ArrayList;
import java.util.function.BooleanSupplier;
import java.util.stream.Collectors;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Arrays;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import vn.smartlibrary.ai.AiServiceClient.BookText;
import vn.smartlibrary.ai.AiServiceClient.Ranking;

@Component
public class DiscoveryIndex {
    private static final String MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2";
    private static final String SUMMARY_VERSION = "qwen2.5-0.5b-q4km-9217f5db-prompt1";
    private final JdbcTemplate jdbc;
    public DiscoveryIndex(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<String> summary(BookText book) {
        return jdbc.queryForList("""
            SELECT summary FROM library_summary WHERE book_id=? AND source_text=? AND version=?
            """,String.class,book.id(),book.description(),SUMMARY_VERSION).stream().findFirst();
    }

    public void storeSummary(BookText book, String result) {
        jdbc.update("""
            INSERT INTO library_summary(book_id,source_text,version,summary) VALUES (?,?,?,?)
            ON CONFLICT (book_id) DO UPDATE SET source_text=excluded.source_text, version=excluded.version, summary=excluded.summary
            """,book.id(),book.description(),SUMMARY_VERSION,result);
    }

    private static String vector(float[] data) {
        if (data == null || data.length != 384) throw new IllegalArgumentException("Wrong vector size");
        double length = 0;
        for (float value : data) {
            if (!Float.isFinite(value)) throw new IllegalArgumentException("Invalid vector");
            length += value * value;
        }
        if (length == 0) throw new IllegalArgumentException("Empty vector");
        return Arrays.toString(data);
    }

    public Ranking search(String query, List<BookText> books, AiServiceClient ai, BooleanSupplier permit) {
        if (books.isEmpty()) return new Ranking(List.of(), "none");
        var sources = new HashMap<String,String>();
        for (var book : books) {
            String description = book.description().strip().replaceAll("\\s+", " ");
            sources.put(book.id(), book.title()+". "+book.author()+". "+book.genre()+". "
                + description.substring(0,Math.min(1600,description.length())));
        }
        Map<String,String> stored = new HashMap<>();
        jdbc.query("SELECT book_id,source_text FROM library_embedding WHERE model=?", rs -> {
            stored.put(rs.getString(1),rs.getString(2));
        }, MODEL);
        var missing = books.stream().filter(book -> !sources.get(book.id()).equals(stored.get(book.id()))).toList();
        String target = null;
        for (int start=0; start<missing.size() || start==0; start+=127) {
            var group = missing.subList(start,Math.min(start+127,missing.size()));
            var texts = new ArrayList<String>();
            texts.add(query);
            group.forEach(book -> texts.add(sources.get(book.id())));
            if (!permit.getAsBoolean()) throw new IllegalArgumentException("AI request limit");
            var batch = ai.embed(texts);
            if (!MODEL.equals(batch.model()) || batch.vectors()==null || batch.vectors().size()!=texts.size())
                throw new IllegalArgumentException("Invalid embedding response");
            target = vector(batch.vectors().getFirst());
            for (int i=0;i<group.size();i++) {
                var book = group.get(i);
                jdbc.update("""
                    INSERT INTO library_embedding(book_id,source_text,model,embedding) VALUES (?,?,?,CAST(? AS vector))
                    ON CONFLICT (book_id) DO UPDATE SET source_text=excluded.source_text,model=excluded.model,embedding=excluded.embedding
                    """,book.id(),sources.get(book.id()),MODEL,vector(batch.vectors().get(i+1)));
            }
        }
        String placeholders = books.stream().map(book -> "?").collect(Collectors.joining(","));
        var params = new ArrayList<Object>();
        params.add(target);
        params.add(MODEL);
        params.add(target);
        books.forEach(book -> params.add(book.id()));
        var ids = jdbc.query("""
            SELECT book_id, source_text, 1-(embedding <=> CAST(? AS vector)) AS score
            FROM library_embedding WHERE model=? AND 1-(embedding <=> CAST(? AS vector)) >= 0.30
            AND book_id IN (""" + placeholders + ") ORDER BY score DESC,book_id",
            (rs,n) -> Map.entry(rs.getString(1),rs.getString(2)),params.toArray());
        var result = ids.stream().filter(entry -> entry.getValue().equals(sources.get(entry.getKey())))
                .map(Map.Entry::getKey).limit(5).toList();
        return new Ranking(result,"embedding");
    }
}
