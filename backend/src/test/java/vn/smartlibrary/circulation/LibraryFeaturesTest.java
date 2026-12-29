package vn.smartlibrary.circulation;

import org.junit.jupiter.api.*;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import vn.smartlibrary.accounts.Accounts.User;
import vn.smartlibrary.circulation.LibraryService.*;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class LibraryFeaturesTest extends LibraryFixture {
    MockMvc http;
    MockHttpSession session(User user) {
        var s = new MockHttpSession();
        s.setAttribute("libraryUser", user);
        return s;
    }

    @BeforeEach void web() {
        http = MockMvcBuilders.standaloneSetup(new LibraryController(library)).build();
    }

    @Test void pageAfterFilteringAndStableTieBreak() throws Exception {
        for (int i = 10; i < 23; i++)
            jdbc.update("INSERT INTO library_book(id,title,author,genre,description) VALUES (?, 'Đất rừng','An','Novel','Text')","B"+i);
        http.perform(get("/api/library/catalog").session(session(READER)).param("q","dat   rung").param("page","2"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(13))
            .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].id").value("B22"));
        http.perform(get("/api/library/catalog").session(session(READER)).param("page","0"))
            .andExpect(status().isBadRequest());
    }

    @Test void ownProfileComesFromSession() throws Exception {
        http.perform(get("/api/library/me").session(session(READER)).param("id","R2"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value("R1"))
            .andExpect(jsonPath("$.password").doesNotExist());
        http.perform(get("/api/library/me").session(session(STAFF))).andExpect(status().isForbidden());
        http.perform(get("/api/library/me")).andExpect(status().isUnauthorized());
    }

    @Test void readerCannotRetireCopy() throws Exception {
        http.perform(post("/api/library/copies/C1/retire").session(session(READER)).header("X-Library-Request","1"))
            .andExpect(status().isForbidden());
    }

    @Test void openLoanProtectsCopy() throws Exception {
        borrow("R1","C1");
        http.perform(post("/api/library/copies/C1/retire").session(session(STAFF)).header("X-Library-Request","1"))
            .andExpect(status().isConflict());
    }

    @Test void retirementPreservesHistoryAndOtherCopies() throws Exception {
        library.addCopy("B1",new CopyInput("C2","A1"));
        borrow("R1","C1");
        library.receive(new ReturnInput("C1",loan().id(),"Tốt"), STAFF);
        http.perform(post("/api/library/copies/C1/retire").session(session(STAFF)).header("X-Library-Request","1"))
            .andExpect(status().isOk());
        assertThat(loan().copy()).isEqualTo("C1");
        assertThatThrownBy(() -> borrow("R2","C1")).hasMessageContaining("409");
        http.perform(get("/api/library/catalog").session(session(READER)).param("availability","available"))
            .andExpect(jsonPath("$.items[0].availableCount").value(1));
        borrow("R2","C2");
        http.perform(get("/api/library/catalog").session(session(READER)).param("availability","empty"))
            .andExpect(jsonPath("$.total").value(1));
    }

    @Test void damageRequiresNonblankReasonBeforeClosing() throws Exception {
        borrow("R1","C1");
        for (String condition : new String[]{"Hỏng","Mất"}) {
            http.perform(post("/api/library/loans/return").session(session(STAFF)).header("X-Library-Request","1")
                    .contentType("application/json").content("""
                    {"barcode":"C1","loanId":"%s","condition":"%s","reason":"  "}
                    """.formatted(loan().id(),condition)))
                .andExpect(status().isBadRequest());
            assertThat(loan().returned()).isNull();
        }
    }

    @Test void returnHistorySurvivesCopyRepairAndReplay() throws Exception {
        borrow("R1","C1");
        jdbc.update("UPDATE library_loan SET due=?",today.minusDays(1));
        String id = loan().id();
        http.perform(post("/api/library/loans/return").session(session(STAFF)).header("X-Library-Request","1")
                .contentType("application/json").content("""
                {"barcode":"C1","loanId":"%s","condition":"Hỏng","reason":" Rách bìa "}
                """.formatted(id))).andExpect(status().isOk());
        jdbc.update("UPDATE library_copy SET condition='Tốt'");
        library.receive(new ReturnInput("C1",id,"Tốt"), STAFF);
        http.perform(get("/api/library").session(session(READER)))
            .andExpect(jsonPath("$.loans[0].returnCondition").value("Hỏng"))
            .andExpect(jsonPath("$.loans[0].reason").value("Rách bìa"))
            .andExpect(jsonPath("$.loans[0].late").value(true))
            .andExpect(jsonPath("$.loans[0].returnedAt").isNotEmpty());
    }
    @Test void threeReminderDatesAndNoDuplicates() {
        borrow("R1","C1");
        var due = loan().due();
        for (int offset : new int[]{-3,-2,-1,0,1,2}) {
            int n = library.generateReminders(due.plusDays(offset));
            assertThat(n).isEqualTo(offset == -2 || offset == 0 || offset == 1 ? 1 : 0);
            assertThat(library.generateReminders(due.plusDays(offset))).isZero();
        }
        assertThat(library.reminders(READER)).extracting(Reminder::kind)
            .containsExactlyInAnyOrder("UPCOMING","DUE","OVERDUE");
    }

    @Test void onlyOwnerCanReadOrMarkReminder() throws Exception {
        borrow("R1","C1");
        library.generateReminders(loan().due());
        long id = library.reminders(READER).getFirst().id();
        var other = new User("R2","reader","R2");
        String path = "/api/library/me/reminders";
        http.perform(get(path).session(session(other))).andExpect(jsonPath("$.length()").value(0));
        http.perform(get(path).session(session(STAFF))).andExpect(status().isForbidden());
        http.perform(put(path+"/"+id+"/read").session(session(other)).header("X-Library-Request","1"))
            .andExpect(status().isNotFound());
        assertThat(library.reminders(READER).getFirst().read()).isFalse();
        for (int i=0;i<2;i++)
            http.perform(put(path+"/"+id+"/read").session(session(READER)).header("X-Library-Request","1"))
                .andExpect(status().isOk());
        http.perform(get(path).session(session(READER))).andExpect(jsonPath("$[0].read").value(true));
    }

    @Test void renewalChangesScheduleAndReturnStopsAllReminders() {
        borrow("R1","C1");
        var before = loan();
        library.generateReminders(before.due().minusDays(2));
        library.renew(before.id(),STAFF);
        assertThat(library.reminders(READER)).isEmpty();
        assertThat(library.generateReminders(before.due())).isZero();
        assertThat(library.generateReminders(loan().due().minusDays(2))).isOne();
        library.receive(new ReturnInput("C1",before.id(),"Tốt"),STAFF);
        assertThat(library.reminders(READER)).isEmpty();
        assertThat(library.generateReminders(loan().due())).isZero();
    }
    @Test void reminderJobRunsAtEightVietnamTimeAndIsRepeatable() throws Exception {
        var schedule = ReminderJob.class.getMethod("run")
                .getAnnotation(org.springframework.scheduling.annotation.Scheduled.class);
        var start = java.time.ZonedDateTime.parse("2027-01-01T00:59:00Z")
                .withZoneSameInstant(java.time.ZoneId.of(schedule.zone()));
        var cron = org.springframework.scheduling.support.CronExpression.parse(schedule.cron());
        var next = cron.next(start);
        assertThat(next.toInstant()).isEqualTo(java.time.Instant.parse("2027-01-01T01:00:00Z"));
        assertThat(cron.next(next)).isEqualTo(next.plusDays(1));
        borrow("R1","C1");
        jdbc.update("UPDATE library_loan SET due=?",today);
        var job = new ReminderJob(library);
        job.run();
        job.run();
        assertThat(library.reminders(READER)).extracting(Reminder::kind).containsExactly("DUE");
    }

    @Test void lostBookWithReasonIsNeverAvailable() throws Exception {
        borrow("R1","C1");
        library.receive(new ReturnInput("C1",loan().id(),"Mất","Thất lạc"), STAFF);
        assertThat(loan().reason()).isEqualTo("Thất lạc");
        assertThat(loan().returnCondition()).isEqualTo("Mất");
        assertThat(loan().late()).isFalse();
        assertThat(library.catalog(READER,"","","available",1,12).total()).isZero();
        assertThatThrownBy(() -> borrow("R2","C1")).hasMessageContaining("409");
    }
}
