import { test } from "node:test";
import assert from "node:assert/strict";
import { available, pageSlice, returnInfo, copyStatus, borrowError, cardStatus, day, loanStatus, normalize, renewError } from "../src/library.ts";

function fixture() {
  return {
    books: [{ id: "B", active: true }],
    copies: [{ barcode: "C", bookId: "B", borrowed: false, condition: "Tốt" }],
    readers: [{ id: "R", expiry: day(14), locked: false }],
    loans: [],
  };
}

test("Tiếng Việt có và không dấu cho cùng khóa tìm", () => {
  assert.equal(normalize(" ĐẤT RỪNG "), "dat rung");
});

test("Ngày hạn qua năm mới và tháng nhuận", () => {
  assert.equal(day(14, "2026-12-24"), "2027-01-07");
  assert.equal(day(1, "2028-02-28"), "2028-02-29");
});

test("Thẻ có hiệu lực đến hết ngày ghi trên thẻ", () => {
  assert.equal(cardStatus({ expiry: day() }), "Hoạt động");
  assert.equal(cardStatus({ expiry: day(-1) }), "Hết hạn");
});

test("Phân biệt hạn hôm nay, sắp đến hạn, quá hạn và đã trả", () => {
  assert.equal(loanStatus({ due: day(3) }), "Đang mượn");
  assert.equal(loanStatus({ due: day(2) }), "Sắp đến hạn");
  assert.equal(loanStatus({ due: day() }), "Đến hạn hôm nay");
  assert.equal(loanStatus({ due: day(-1) }), "Quá hạn");
  assert.equal(loanStatus({ due: day(-1), returned: day() }), "Đã trả");
});

test("Đầu sách ngừng lưu hành không có bản sẵn để mượn", () => {
  const db = fixture();
  db.books[0].active = false;
  assert.equal(copyStatus(db, db.copies[0]), "Ngừng lưu hành");
  assert.equal(available(db, db.copies[0]), false);
  assert.match(borrowError(db, "R", "C"), /không thể cho mượn/);
});

test("Không cho mượn bản bận ngay cả khi phiếu không nằm trong danh sách", () => {
  const db = fixture();
  db.copies[0].borrowed = true;
  assert.equal(copyStatus(db, db.copies[0]), "Đang mượn");
  assert.equal(available(db, db.copies[0]), false);
  assert.match(borrowError(db, "R", "C"), /đang được mượn/);
});

test("Bản hỏng hoặc mất bị loại khỏi tồn khả dụng", () => {
  const db = fixture();
  assert.equal(available(db, db.copies[0]), true);
  for (const condition of ["Hỏng", "Mất"]) {
    db.copies[0].condition = condition;
    assert.equal(available(db, db.copies[0]), false);
    assert.match(borrowError(db, "R", "C"), /không thể cho mượn/);
  }
});

test("Cho mượn nếu thẻ vừa đủ 14 ngày", () => {
  const db = fixture();
  assert.equal(borrowError(db, "R", "C"), undefined);
  db.readers[0].expiry = day(13);
  assert.match(borrowError(db, "R", "C"), /14 ngày/);
});

test("Không mượn thêm bản khác cùng đầu sách đến khi đã trả", () => {
  const db = fixture();
  db.copies.push({ ...db.copies[0], barcode: "C2", borrowed: true });
  db.loans.push({ reader: "R", copy: "C2", due: day(2) });
  assert.match(borrowError(db, "R", "C"), /đầu sách này/);
  db.loans[0].returned = day();
  db.copies[1].borrowed = false;
  assert.equal(borrowError(db, "R", "C"), undefined);
});

test("Gia hạn tính từ hạn cũ, giới hạn một lần", () => {
  const db = fixture();
  const loan = { reader: "R", due: day(7) };
  db.loans.push(loan);
  assert.equal(renewError(db, loan), undefined);
  assert.match(renewError(db, { ...loan, due: day(8) }), /hạn thẻ/);
  assert.match(renewError(db, { ...loan, renewed: true }), /một lần/);
});

test("Phiếu khác quá hạn chặn gia hạn cho cùng độc giả", () => {
  const db = fixture();
  const loan = { reader: "R", due: day() };
  db.loans.push(loan, { reader: "R", due: day(-1) });
  assert.match(renewError(db, loan), /quá hạn/);
  db.loans[1].reader = "OTHER";
  assert.equal(renewError(db, loan), undefined);
});

test("Bản ngừng lưu hành không tính vào tồn và không cho mượn", () => {
  const db = fixture();
  db.copies[0].retired = true;
  assert.equal(available(db, db.copies[0]), false);
  assert.equal(copyStatus(db, db.copies[0]), "Ngừng lưu hành");
  assert.match(borrowError(db, "R", "C"), /không thể cho mượn/);
});

test("Tìm theo từ khóa bỏ khoảng trắng thừa", () => {
  assert.equal(normalize(" Đất   rừng  "), "dat rung");
});

test("Lịch sử giữ tình trạng khi trả, không suy đoán dữ liệu cũ", () => {
  assert.equal(returnInfo({}), "Chưa ghi nhận");
  assert.equal(returnInfo({returnCondition:"Mất", reason:"Thất lạc", late:true}), "Mất · Thất lạc · Trả trễ");
});

test("Phân trang danh mục sau khi lọc và giữ thứ tự xếp hạng", () => {
  const rows = Array.from({length: 25}, (_,i) => 25-i);
  assert.deepEqual(pageSlice(rows, 3), [1]);
  assert.deepEqual(pageSlice(rows, 2), rows.slice(12,24));
  assert.deepEqual(pageSlice([], 1), []);
});
test("Lọc phiếu sắp đến hạn và tách riêng ngày đến hạn", async () => {
  const { matchesLoanFilter } = await import("../src/library.ts");
  assert.equal(matchesLoanFilter({due:day(2)}, "Sắp đến hạn"), true);
  assert.equal(matchesLoanFilter({due:day()}, "Sắp đến hạn"), false);
  assert.equal(matchesLoanFilter({due:day(-1)}, "Đang mượn"), true);
  assert.equal(matchesLoanFilter({due:day(1),returned:day()}, "Đang mượn"), false);
});
