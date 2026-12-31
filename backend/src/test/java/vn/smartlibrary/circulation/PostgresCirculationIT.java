package vn.smartlibrary.circulation;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.accounts.Accounts.User;
import vn.smartlibrary.circulation.LibraryService.*;

import static org.assertj.core.api.Assertions.*;

// Run through test-postgres.ps1. No shared transactions across worker threads.
@ContextConfiguration(classes = PostgresCirculationIT.PostgresConfig.class, inheritLocations = false)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class PostgresCirculationIT extends LibraryFixture {
    @Configuration
    @EnableTransactionManagement
    @Import({LibraryService.class, vn.smartlibrary.community.CommunityService.class})
    static class PostgresConfig extends LibraryFixture.Config {
        @Override @Bean
        DataSource dataSource() {
            int port = Integer.parseInt(System.getenv("LIBRARY_TEST_PORT"));
            String schema = "test_" + UUID.randomUUID().toString().replace("-", "");
            var db = new DriverManagerDataSource("jdbc:postgresql://127.0.0.1:" + port
                    + "/library_test?socketTimeout=10&connectTimeout=3", "postgres", System.getenv("LIBRARY_TEST_PASSWORD"));
            new JdbcTemplate(db).execute("CREATE SCHEMA " + schema);
            new JdbcTemplate(db).execute("CREATE EXTENSION IF NOT EXISTS vector");
            db.setUrl("jdbc:postgresql://127.0.0.1:" + port
                    + "/library_test?socketTimeout=10&connectTimeout=3&currentSchema=" + schema + ",public");
            new ResourceDatabasePopulator(new ClassPathResource("db/changelog/library.sql"), new ClassPathResource("db/changelog/features.sql"), new ClassPathResource("db/changelog/discovery.sql"), new ClassPathResource("db/changelog/community.sql"), new ClassPathResource("db/changelog/moderation.sql")).execute(db);
            return db;
        }
    }

    private List<Integer> race(Runnable first, Runnable second) throws Exception {
        var gate = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var results = List.of(first, second).stream().map(action -> pool.submit(() -> {
                gate.await(5, TimeUnit.SECONDS);
                try {
                    action.run();
                    return 200;
                } catch (ResponseStatusException e) {
                    return e.getStatusCode().value();
                }
            })).toList();
            return List.of(results.get(0).get(15, TimeUnit.SECONDS), results.get(1).get(15, TimeUnit.SECONDS));
        }
    }

    @Test
    void concurrentBorrowersOnlyOneGetsCopy() throws Exception {
        assertThat(race(() -> borrow("R1", "C1"), () -> borrow("R2", "C1")))
                .containsExactlyInAnyOrder(200, 409);
        assertThat(loan().copy()).isEqualTo("C1");
        assertThat(events("BORROW")).isOne();
    }

    @Test
    void simultaneousRequestsCannotExceedThreeLoans() throws Exception {
        for (int i = 2; i <= 4; i++) {
            String id = library.saveBook(null, new BookInput("Book "+i, "Author", null, "Genre", "Description"));
            library.addCopy(id, new CopyInput("C"+i, "A"));
        }
        borrow("R1", "C1");
        borrow("R1", "C2");
        assertThat(race(() -> borrow("R1", "C3"), () -> borrow("R1", "C4")))
                .containsExactlyInAnyOrder(200, 409);
        assertThat(library.snapshot(STAFF).loans()).hasSize(3);
        assertThat(events("BORROW")).isEqualTo(3);
    }

    @Test
    void concurrentReturnsAreIdempotent() throws Exception {
        borrow("R1", "C1");
        var input = new ReturnInput("C1", loan().id(), "Tốt");
        Runnable receive = () -> library.receive(input, STAFF);
        assertThat(race(receive, receive)).containsExactly(200, 200);
        assertThat(events("RETURN")).isOne();
        assertThat(loan().returned()).isNotNull();
        borrow("R2", "C1");
        assertThat(library.snapshot(STAFF).loans()).hasSize(2);
    }

    @Test
    void simultaneousRenewalsOnlyAddOneWeek() throws Exception {
        borrow("R1", "C1");
        var before = loan();
        Runnable renew = () -> library.renew(before.id(), STAFF);
        assertThat(race(renew, renew)).containsExactlyInAnyOrder(200, 409);
        assertThat(loan().due()).isEqualTo(before.due().plusDays(7));
        assertThat(events("RENEW")).isOne();
    }

    @Test
    void auditFailureRollsBackBorrow() {
        var missing = new User("UNKNOWN", "staff", null);
        assertThatThrownBy(() -> library.borrow(new BorrowInput("R1", "C1"), missing))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(library.snapshot(STAFF).loans()).isEmpty();
        assertThat(events("BORROW")).isZero();
        borrow("R2", "C1");
        assertThat(loan().reader()).isEqualTo("R2");
    }

    @Test
    void auditFailureRollsBackBothReturnAndDamage() {
        borrow("R1", "C1");
        var input = new ReturnInput("C1", loan().id(), "Hỏng", "Rách trang");
        assertThatThrownBy(() -> library.receive(input, new User("UNKNOWN", "staff", null)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(loan().returned()).isNull();
        assertThat(library.snapshot(STAFF).copies().getFirst().condition()).isEqualTo("Tốt");
        assertThat(events("RETURN")).isZero();
    }

    @Test
    void invalidPasswordDoesNotLeaveOrphanCard() {
        var input = new ReaderInput("R3", "An", today.plusDays(90), "short");
        assertThatThrownBy(() -> library.saveReader(null, input)).isInstanceOf(ResponseStatusException.class);
        assertThat(library.snapshot(STAFF).readers()).extracting(Reader::id).containsExactlyInAnyOrder("R1","R2");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM library_account WHERE username='R3'", Integer.class)).isZero();
    }
    @Test void concurrentReminderJobsCreateOneNotification() throws Exception {
        borrow("R1","C1");
        var due = loan().due();
        Runnable job = () -> library.generateReminders(due);
        assertThat(race(job, job)).containsExactly(200,200);
        assertThat(library.reminders(READER)).hasSize(1);
    }

    @Test void summaryCacheIsInvalidAfterSourceChange() {
        var index = new vn.smartlibrary.ai.DiscoveryIndex(jdbc);
        var source = new vn.smartlibrary.ai.AiServiceClient.BookText("B1","Dế Mèn","Tô Hoài","Truyện","Phiêu lưu");
        index.storeSummary(source,"Tóm tắt cũ");
        assertThat(index.summary(source)).contains("Tóm tắt cũ");
        var edited = new vn.smartlibrary.ai.AiServiceClient.BookText("B1","Dế Mèn","Tô Hoài","Truyện","Mô tả mới");
        assertThat(index.summary(edited)).isEmpty();
        index.storeSummary(edited,"Tóm tắt mới");
        assertThat(index.summary(edited)).contains("Tóm tắt mới");
    }

    @Test void pgvectorRetrievesOnlyMatchingCandidatesAndReusesUnchangedVectors() {
        var index = new vn.smartlibrary.ai.DiscoveryIndex(jdbc);
        var ai = org.mockito.Mockito.mock(vn.smartlibrary.ai.AiServiceClient.class);
        var source = new vn.smartlibrary.ai.AiServiceClient.BookText("B1","Dế Mèn","Tô Hoài","Truyện","Phiêu lưu");
        float[] vector = new float[384];
        vector[0]=1;
        String model = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2";
        org.mockito.Mockito.when(ai.embed(org.mockito.ArgumentMatchers.anyList())).thenAnswer(call -> {
            List<String> input = call.getArgument(0);
            return new vn.smartlibrary.ai.AiServiceClient.Embeddings(model,input.stream().map(text -> vector).toList());
        });
        assertThat(index.search("truyện",List.of(source),ai,()->true).bookIds()).containsExactly("B1");
        assertThat(index.search("truyện",List.of(source),ai,()->true).bookIds()).containsExactly("B1");
        org.mockito.Mockito.verify(ai).embed(List.of("truyện"));
        assertThat(index.search("truyện",List.of(),ai,()->true).bookIds()).isEmpty();
        var edited = new vn.smartlibrary.ai.AiServiceClient.BookText("B1","Dế Mèn","Tô Hoài","Truyện","Mô tả mới");
        index.search("truyện",List.of(edited),ai,()->true);
        assertThat(jdbc.queryForObject("SELECT source_text FROM library_embedding",String.class)).contains("Mô tả mới");
    }

    @org.springframework.beans.factory.annotation.Autowired vn.smartlibrary.community.CommunityService community;

    @Test void onlyOneConcurrentModeratorCanPublishTheSameVersion() throws Exception {
        jdbc.update("INSERT INTO library_account VALUES ('R1','unused','reader','R1'),('STAFF2','unused','staff',NULL)");
        var input = new vn.smartlibrary.community.CommunityService.Input(null,"REVIEW","Đọc Dế Mèn",
                "Một câu chuyện về tình bạn và hành trình trưởng thành trong thế giới tự nhiên.",
                "reading", List.of("B1"),List.of(),false,false,null,null,null,null);
        var post=community.create(READER,input,null);
        community.submit(READER,post.id(),1,false);
        var second=new User("STAFF2","staff",null);
        assertThat(race(()->community.decide(STAFF,post.id(),false,1,"APPROVE","",false),
                ()->community.decide(second,post.id(),false,1,"APPROVE","",false))).containsExactlyInAnyOrder(200,409);
        assertThat(community.posts(READER,"","","","",1,10).total()).isOne();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM community_decision",Integer.class)).isOne();
    }
}
