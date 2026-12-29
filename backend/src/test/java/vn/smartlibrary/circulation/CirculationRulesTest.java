package vn.smartlibrary.circulation;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import vn.smartlibrary.circulation.LibraryService.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CirculationRulesTest extends LibraryFixture {
    private void conflict(Runnable operation, String detail) {
        var error = assertThrows(ResponseStatusException.class, operation::run);
        assertThat(error.getStatusCode().value()).isEqualTo(409);
        assertThat(error.getReason()).contains(detail);
    }

    private void expiry(int days) {
        jdbc.update("UPDATE library_reader SET expiry=? WHERE id='R1'", today.plusDays(days));
    }

    private void existingLoan(int number, int daysUntilDue) {
        String book = library.saveBook(null, new BookInput("Book " + number, "Author", null, "Genre", "Text"));
        String code = "EX" + number;
        library.addCopy(book, new CopyInput(code, "B2"));
        var due = today.plusDays(daysUntilDue);
        jdbc.update("INSERT INTO library_loan(id,barcode,reader_id,start_date,due,original_due) VALUES (?,?,'R1',?,?,?)",
                "L" + number, code, due.minusDays(14), due, due);
    }

    @Test
    void duplicateBarcodeIsRejectedAfterNormalization() {
        conflict(() -> library.addCopy("B1", new CopyInput(" c1 ", "A2")), "Mã vạch");
        assertThat(library.snapshot(STAFF).copies()).extracting(Copy::shelf).containsExactly("A1");
    }

    @Test
    void cannotRetireTitleWhileCopyIsOnLoan() {
        borrow("R1", "C1");
        conflict(() -> library.retire("B1"), "đang mượn");
        assertThat(library.snapshot(STAFF).books().getFirst().active()).isTrue();
    }

    @Test
    void expiryExactlyOnDueDateAllowsFourteenDayLoan() {
        expiry(14);
        borrow("R1", "C1");
        var row = loan();
        assertThat(row.start()).isEqualTo(today);
        assertThat(row.due()).isEqualTo(today.plusDays(14));
        assertThat(row.originalDue()).isEqualTo(row.due());
        assertThat(row.returned()).isNull();
        assertThat(events("BORROW")).isOne();
    }

    @Test
    void lockedCardCannotBorrow() {
        library.setLock("R1", true, STAFF);
        conflict(() -> borrow("R1", "C1"), "đã khóa");
        assertThat(library.snapshot(STAFF).loans()).isEmpty();
    }

    @Test
    void expiredCardCannotBorrow() {
        expiry(-1);
        conflict(() -> borrow("R1", "C1"), "hết hạn");
        assertThat(events("BORROW")).isZero();
    }

    @Test
    void expiryOneDayBeforeDueDateBlocksLoan() {
        expiry(13);
        conflict(() -> borrow("R1", "C1"), "14 ngày");
        assertThat(library.snapshot(STAFF).loans()).isEmpty();
    }

    @Test
    void secondReaderCannotBorrowBusyCopy() {
        borrow("R1", "C1");
        conflict(() -> borrow("R2", "C1"), "đang được mượn");
        assertThat(loan().reader()).isEqualTo("R1");
        assertThat(events("BORROW")).isOne();
    }

    @Test
    void damagedReturnRemovesCopyFromLending() {
        borrow("R1", "C1");
        library.receive(new ReturnInput("C1", loan().id(), "Hỏng", "Rách trang"), STAFF);
        conflict(() -> borrow("R2", "C1"), "không thể cho mượn");
        assertThat(library.snapshot(STAFF).copies().getFirst().condition()).isEqualTo("Hỏng");
    }

    @Test
    void yesterdayOverdueLoanBlocksNewBorrowing() {
        existingLoan(1, -1);
        conflict(() -> borrow("R1", "C1"), "quá hạn");
        assertThat(loan().id()).isEqualTo("L1");
    }

    @Test
    void thirdLoanIsAllowedButFourthIsRejected() {
        existingLoan(1, 0);
        existingLoan(2, 1);
        borrow("R1", "C1");
        var title = library.saveBook(null, new BookInput("Fourth", "A", null, "G", "D"));
        library.addCopy(title, new CopyInput("C4", "A4"));
        conflict(() -> borrow("R1", "C4"), "3 phiếu");
        assertThat(library.snapshot(STAFF).loans()).hasSize(3);
    }

    @Test
    void sameReaderCannotHoldTwoCopiesOfOneTitle() {
        library.addCopy("B1", new CopyInput("C2", "A2"));
        borrow("R1", "C1");
        conflict(() -> borrow("R1", "C2"), "đầu sách này");
        assertThat(loan().copy()).isEqualTo("C1");
    }

    @Test
    void lockedReaderCanStillReturnGoodCopy() {
        borrow("R1", "C1");
        library.setLock("R1", true, STAFF);
        library.receive(new ReturnInput("C1", loan().id(), "Tốt"), STAFF);
        assertThat(loan().returned()).isEqualTo(today);
        assertThat(library.snapshot(STAFF).copies().getFirst().borrowed()).isFalse();
        assertThat(events("RETURN")).isOne();
    }

    @Test
    void replayingOldReturnCannotCloseNewLoanOrChangeCopy() {
        borrow("R1", "C1");
        String old = loan().id();
        library.receive(new ReturnInput("C1", old, "Tốt"), STAFF);
        borrow("R2", "C1");
        library.receive(new ReturnInput("C1", old, "Mất"), STAFF);
        var view = library.snapshot(STAFF);
        assertThat(view.loans()).filteredOn(l -> l.returned() == null)
                .extracting(Loan::reader).containsExactly("R2");
        assertThat(view.copies().getFirst().condition()).isEqualTo("Tốt");
        assertThat(events("RETURN")).isOne();
    }

    @Test
    void renewalAddsSevenDaysToOldDueEvenAtCardBoundary() {
        expiry(21);
        borrow("R1", "C1");
        library.renew(loan().id(), STAFF);
        var renewed = loan();
        assertThat(renewed.renewed()).isTrue();
        assertThat(renewed.due()).isEqualTo(today.plusDays(21));
        assertThat(renewed.originalDue()).isEqualTo(today.plusDays(14));
        assertThat(events("RENEW")).isOne();
    }

    @Test
    void secondRenewalCannotExtendDueAgain() {
        borrow("R1", "C1");
        String id = loan().id();
        library.renew(id, STAFF);
        conflict(() -> library.renew(id, STAFF), "đã được gia hạn");
        assertThat(loan().due()).isEqualTo(today.plusDays(21));
        assertThat(events("RENEW")).isOne();
    }

    @Test
    void renewalCannotExceedCardExpiry() {
        expiry(20);
        borrow("R1", "C1");
        String id = loan().id();
        conflict(() -> library.renew(id, STAFF), "hạn thẻ");
        assertThat(loan().renewed()).isFalse();
    }

    @Test
    void otherOverdueLoanBlocksRenewalOfCurrentLoan() {
        existingLoan(1, -1);
        existingLoan(2, 0);
        conflict(() -> library.renew("L2", STAFF), "quá hạn");
        assertThat(events("RENEW")).isZero();
    }
}
