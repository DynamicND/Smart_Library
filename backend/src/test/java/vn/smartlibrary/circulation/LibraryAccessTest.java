package vn.smartlibrary.circulation;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import vn.smartlibrary.accounts.AuthController;
import vn.smartlibrary.circulation.LibraryService.Loan;
import vn.smartlibrary.circulation.LibraryService.Reader;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class LibraryAccessTest extends LibraryFixture {
    private MockMvc http;

    @BeforeEach
    void setupHttp() {
        http = MockMvcBuilders.standaloneSetup(new AuthController(accounts), new LibraryController(library)).build();
    }

    private MockHttpSession login() throws Exception {
        accounts.createReaderAccount("R1", "reader-test-123");
        var result = http.perform(post("/api/auth/login").header("X-Library-Request", "1")
                .contentType("application/json")
                .content("""
                        {"username":" r1 ","password":"reader-test-123"}
                        """))
                .andExpect(status().isOk()).andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    @Test
    void normalizedLoginRestoresOnlyTheReadersIdentity() throws Exception {
        http.perform(get("/api/auth/session").session(login()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("R1"))
                .andExpect(jsonPath("$.role").value("reader"))
                .andExpect(jsonPath("$.readerId").value("R1"))
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void wrongPasswordDoesNotIssueSession() throws Exception {
        accounts.createReaderAccount("R1", "reader-test-123");
        var result = http.perform(post("/api/auth/login").header("X-Library-Request", "1")
                .contentType("application/json").content("""
                        {"username":"R1","password":"wrong-password"}
                        """)).andExpect(status().isUnauthorized()).andReturn();
        assertThat(result.getRequest().getSession(false)).isNull();
    }

    @Test
    void logoutInvalidatesExistingSession() throws Exception {
        var session = login();
        http.perform(post("/api/auth/logout").session(session).header("X-Library-Request", "1"))
                .andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
    }

    @Test
    void anonymousUserCannotReadLibrary() throws Exception {
        http.perform(get("/api/library")).andExpect(status().isUnauthorized());
    }

    @Test
    void readerCannotBorrowAtStaffEndpoint() throws Exception {
        http.perform(post("/api/library/loans/borrow").session(login()).header("X-Library-Request", "1")
                .contentType("application/json").content("""
                        {"reader":"R1","barcode":"C1"}
                        """)).andExpect(status().isForbidden());
        assertThat(library.snapshot(STAFF).loans()).isEmpty();
    }

    @Test
    void readerCannotLockAnotherCard() throws Exception {
        http.perform(put("/api/library/readers/R2/lock").session(login()).header("X-Library-Request", "1")
                .contentType("application/json").content("{\"locked\":true}"))
                .andExpect(status().isForbidden());
        assertThat(library.snapshot(STAFF).readers()).noneMatch(Reader::locked);
    }

    @Test
    void snapshotHidesOtherCardsAndLoansButPreservesStock() {
        borrow("R2", "C1");
        var view = library.snapshot(READER);
        assertThat(view.readers()).extracting(Reader::id).containsExactly("R1");
        assertThat(view.loans()).isEmpty();
        assertThat(view.copies()).singleElement().matches(copy -> copy.borrowed());
        assertThat(library.snapshot(STAFF).loans()).extracting(Loan::reader).containsExactly("R2");
    }

    @Test
    void preferenceIsOptInAndScopedToCurrentReader() {
        assertThat(library.snapshot(STAFF).readers()).noneMatch(Reader::personalized);
        library.setPreference(READER, true);
        assertThat(library.snapshot(STAFF).readers()).filteredOn(Reader::personalized)
                .extracting(Reader::id).containsExactly("R1");
    }
}
