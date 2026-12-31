package vn.smartlibrary.circulation;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.annotation.Transactional;
import vn.smartlibrary.accounts.Accounts;
import vn.smartlibrary.accounts.Accounts.User;
import vn.smartlibrary.circulation.LibraryService.*;

@SpringJUnitConfig(LibraryFixture.Config.class)
@Transactional
abstract class LibraryFixture {
    @Configuration
    @EnableTransactionManagement
    @Import({LibraryService.class, vn.smartlibrary.community.CommunityService.class})
    static class Config {
        @Bean
        DataSource dataSource() throws IOException {
            var db = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID()
                    + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1");
            var sql = new ClassPathResource("db/changelog/library.sql").getContentAsString(StandardCharsets.UTF_8);
            // H2 lacks partial indexes. Only open loans have a non-null unique key.
            sql = sql.replace("timestamptz", "timestamp with time zone")
                    .replace("CREATE UNIQUE INDEX library_unique_open_copy ON library_loan(barcode) WHERE returned IS NULL",
                            "ALTER TABLE library_loan ADD open_copy varchar(40) GENERATED ALWAYS AS "
                            + "(CASE WHEN returned IS NULL THEN barcode END) UNIQUE");
            new JdbcTemplate(db).execute(sql);
            new JdbcTemplate(db).execute(new ClassPathResource("db/changelog/features.sql").getContentAsString(StandardCharsets.UTF_8));
            new JdbcTemplate(db).execute(new ClassPathResource("db/changelog/community.sql").getContentAsString(StandardCharsets.UTF_8));
            new JdbcTemplate(db).execute(new ClassPathResource("db/changelog/moderation.sql").getContentAsString(StandardCharsets.UTF_8));
            return db;
        }

        @Bean JdbcTemplate jdbc(DataSource db) { return new JdbcTemplate(db); }
        @Bean Accounts accounts(JdbcTemplate jdbc) { return new Accounts(jdbc, "", ""); }
        @Bean DataSourceTransactionManager transactionManager(DataSource db) {
            return new DataSourceTransactionManager(db);
        }
    }

    static final User STAFF = new User("STAFF", "staff", null);
    static final User READER = new User("R1", "reader", "R1");
    @Autowired JdbcTemplate jdbc;
    @Autowired LibraryService library;
    @Autowired Accounts accounts;
    LocalDate today;

    @BeforeEach
    void seed() {
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        jdbc.update("INSERT INTO library_account(username,password_hash,role) VALUES ('STAFF','unused','staff')");
        for (String id : new String[]{"R1", "R2"}) {
            jdbc.update("INSERT INTO library_reader(id,name,expiry) VALUES (?,?,?)", id, id, today.plusDays(60));
        }
        jdbc.update("INSERT INTO library_book(id,title,author,genre,description) VALUES ('B1','Dế Mèn','Tô Hoài','Truyện','Phiêu lưu')");
        library.addCopy("B1", new CopyInput("C1", "A1"));
    }

    void borrow(String reader, String barcode) {
        library.borrow(new BorrowInput(reader, barcode), STAFF);
    }

    Loan loan() {
        var loans = library.snapshot(STAFF).loans();
        org.assertj.core.api.Assertions.assertThat(loans).hasSize(1);
        return loans.getFirst();
    }

    int events(String action) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM library_audit WHERE action=?", Integer.class, action);
    }
}
