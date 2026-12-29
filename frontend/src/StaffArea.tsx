import { useState, type FormEvent, type ReactNode } from "react";
import { message, type Mutation } from "./api";
import { CardsView, CirculationView, CounterView, InventoryView } from "./stitch/StaffViews";
import { Dashboard } from "./stitch/Dashboard";
import { StitchDialog as Drawer } from "./stitch/StitchDialog";
import { available, borrowError, cardStatus, copiesOf, day, loanStatus, normalize, opened, returnInfo, renewError, shortDate, titleOf, type Copy, type Library } from "./library";

type Props = { path: string; db: Library; mutate: Mutation; busy: boolean };
type AreaProps = Omit<Props, "path">;
type Notice = { text: string; error?: boolean };

function Feedback({ notice }: { notice?: Notice }) {
  if (!notice) return null;
  return <p className={"rounded-lg p-3 " + (notice.error ? "bg-error-container text-on-error-container" : "bg-primary-fixed text-on-primary-fixed-variant")}
    role={notice.error ? "alert" : "status"}>{notice.text}</p>;
}

function Control({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block font-label-md text-label-md">{label}{children}</label>;
}
const value = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

export function StaffArea({ path, ...props }: Props) {
  if (path === "/thu-thu/tong-quan") return <Dashboard db={props.db} />;
  if (path === "/thu-thu") return <Counter {...props} />;
  if (path === "/thu-thu/luu-thong") return <Circulation {...props} />;
  if (path.split("?")[0] === "/thu-thu/danh-muc") return <Inventory {...props} />;
  if (path === "/thu-thu/doc-gia") return <Cards {...props} />;
  return <><h1>Không tìm thấy trang</h1><a href="#/thu-thu">Về quầy mượn trả</a></>;
}

function Counter({ db, mutate, busy }: AreaProps) {
  const [mode, setMode] = useState<"borrow" | "return">("borrow");
  const [card, setCard] = useState("");
  const [barcode, setBarcode] = useState("");
  const [condition, setCondition] = useState<Copy["condition"]>("Tốt");
  const [notice, setNotice] = useState<Notice>();
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const found = db.copies.find((item) => item.barcode === barcode);
  const loan = db.loans.find((item) => item.copy === barcode && opened(item));
  const reader = db.readers.find((item) => item.id === (mode === "borrow" ? card : loan?.reader));
  const changeMode = (next: typeof mode) => { setMode(next); setReason(""); setNotice(undefined); };
  function validate() {
    return mode === "borrow" ? borrowError(db, card, barcode)
      : !found ? "Không tìm thấy mã vạch." : !loan ? "Bản sách này không có phiếu mượn đang mở." : undefined;
  }
  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validate();
    if (error) setNotice({ text: error, error: true });
    else { setNotice(undefined); setConfirm(true); }
  }
  async function commit() {
    if (mode === "return" && condition !== "Tốt" && !reason.trim()) return;
    setConfirm(false);
    const error = validate();
    if (error) { setNotice({ text: error, error: true }); return; }
    try {
      if (mode === "borrow") {
        await mutate("POST", "/loans/borrow", { barcode, reader: card });
        setNotice({ text: "Đã lập phiếu mượn. Hạn trả " + shortDate(day(14)) + "." });
      } else {
        await mutate("POST", "/loans/return", { barcode, loanId: loan?.id, condition, reason: condition === "Tốt" ? null : reason.trim() });
        setNotice({ text: "Đã nhận trả. " + (loan && loan.due < day() ? "Phiếu trả trễ. " : "") + "Tình trạng bản: " + condition + "." });
      }
      setReason(""); setCondition("Tốt"); setBarcode("");
    } catch (failure) {
      setNotice({ text: message(failure), error: true });
    }
  }
  return <>
    <CounterView db={db} mode={mode} changeMode={changeMode} card={card} setCard={setCard} barcode={barcode} setBarcode={code => { setBarcode(code); setReason(""); }}
      reader={reader} found={found} condition={condition} setCondition={setCondition} busy={busy} feedback={<Feedback notice={notice} />}
      reset={() => { setCard(""); setBarcode(""); setCondition("Tốt"); setReason(""); setNotice(undefined); }} preview={preview} />
    {confirm && <Drawer title={mode === "borrow" ? "Xác nhận cho mượn" : "Xác nhận nhận trả"} dismiss={() => setConfirm(false)}>
      <p>{titleOf(db, barcode)} · <code>{barcode}</code></p>
      {mode === "borrow" ? <p>Thẻ <code>{card}</code> · Hạn trả {shortDate(day(14))}</p> : <p>Tình trạng bản: {condition}{loan && loan.due < day() ? " · Trả trễ" : ""}</p>}
      {mode === "return" && condition !== "Tốt" && <Control label="Lý do hỏng hoặc mất">
        <textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Mô tả tình trạng hoặc nguyên nhân" />
      </Control>}
      <button className="primary" disabled={busy || (mode === "return" && condition !== "Tốt" && !reason.trim())} onClick={commit}>{mode === "borrow" ? "Xác nhận cho mượn" : "Xác nhận trả sách"}</button>
    </Drawer>}
  </>;
}

function Circulation({ db, mutate, busy }: AreaProps) {
  const [filter, setFilter] = useState("Tất cả");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<Notice>();
  const [selected, setSelected] = useState<string>();
  const loan = db.loans.find((item) => item.id === selected);
  const rows = db.loans.filter((item) => (filter === "Tất cả" || (filter === "Đang mượn" ? opened(item) : loanStatus(item) === filter)) &&
    normalize(item.id + " " + item.reader + " " + titleOf(db, item.copy)).includes(normalize(query)));
  return <>
    <CirculationView db={db} rows={rows} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter}
      select={setSelected} feedback={<Feedback notice={notice} />} />
    {loan && <Drawer title={"Phiếu " + loan.id} dismiss={() => setSelected(undefined)}>
      <p>{titleOf(db, loan.copy)} · <code>{loan.copy}</code></p>
      <p>Hạn trả {shortDate(loan.due)} · {loanStatus(loan)}</p>
      {loan.returned && <p>Ngày trả {shortDate(loan.returned)} · {returnInfo(loan)}</p>}
      {opened(loan) && <><p className="notice">{renewError(db, loan) ?? ("Hạn mới dự kiến " + shortDate(day(7, loan.due)))}</p>
        <div className="actions"><button className="primary" disabled={busy || Boolean(renewError(db, loan))} onClick={async () => {
          try {
            await mutate("POST", "/loans/" + loan.id + "/renew");
            setNotice({ text: "Đã gia hạn phiếu " + loan.id + "." });
          } catch (failure) {
            setNotice({ text: message(failure), error: true });
          }
          setSelected(undefined);
        }}>Gia hạn 7 ngày</button><a href="#/thu-thu">Nhận trả tại quầy</a></div></>}
    </Drawer>}
  </>;
}

function Inventory({ db, mutate, busy }: AreaProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [genre, setGenre] = useState("");
  const requestedBook = new URLSearchParams(location.hash.split("?")[1]).get("book");
  const [activeId, setActiveId] = useState(db.books.find(b=>b.id===requestedBook)?.id??db.books[0]?.id);
  const [edit, setEdit] = useState<"add" | "edit" | "copy">();
  const [notice, setNotice] = useState<Notice>();
  const [formError, setFormError] = useState("");
  const [copyCode, setCopyCode] = useState("");
  const [retire, setRetire] = useState(false);
  const selected = db.books.find((book) => book.id === activeId);
  const copies = selected ? copiesOf(db, selected.id) : [];
  const genres = [...new Set(db.books.map((book) => book.genre))].sort((a, b) => a.localeCompare(b, "vi"));
  const rows = db.books.filter((book) => (!genre || book.genre === genre) && normalize([book.title, book.author, book.isbn].join(" ")).includes(normalize(query)) &&
    (!filter || (filter === "retired" ? !book.active : book.active && copiesOf(db, book.id).some((item) => available(db, item)) === (filter === "available"))));
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      if (edit === "copy" && selected) {
        const barcode = value(data, "barcode").toUpperCase();
        const shelf = value(data, "shelf");
        if (!barcode || !shelf || db.copies.some((copy) => copy.barcode === barcode)) { setFormError("Nhập mã vạch duy nhất và vị trí kệ."); return; }
        await mutate("POST", "/books/" + selected.id + "/copies", { barcode, shelf });
      } else {
        const current = edit === "edit" ? selected : undefined;
        const fields = { title: value(data, "title"), author: value(data, "author"), isbn: value(data, "isbn"), genre: value(data, "genre"), description: value(data, "description") };
        if (!fields.title || !fields.author || !fields.genre || !fields.description) { setFormError("Điền nhan đề, tác giả, thể loại và mô tả."); return; }
        if (fields.isbn && db.books.some((book) => book.id !== current?.id && book.isbn === fields.isbn)) { setFormError("ISBN đã có trong danh mục."); return; }
        if (current) await mutate("PUT", "/books/" + current.id, fields);
        else {
          const record = await mutate<{ id: string }>("POST", "/books", fields);
          setActiveId(record.id);
        }
      }
      setNotice({ text: edit === "copy" ? "Đã thêm bản sao." : "Đã lưu đầu sách." });
      setEdit(undefined);
    } catch (failure) {
      setFormError(message(failure));
    }
  }
  function openEditor(mode: typeof edit) { setFormError(""); setEdit(mode); }
  return <>
    <InventoryView retireCopy={setCopyCode} db={db} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} genres={genres} genre={genre} setGenre={setGenre}
      rows={rows} selected={selected} copies={copies} select={setActiveId} add={() => openEditor("add")} edit={() => openEditor("edit")}
      addCopy={() => openEditor("copy")} retire={() => {
        if (copies.some((copy) => copy.borrowed)) setNotice({ text: "Chưa thể ngừng lưu hành vì còn bản đang mượn.", error: true });
        else setRetire(true);
      }} feedback={<Feedback notice={notice} />} />
    {copyCode && <Drawer title="Ngừng lưu hành bản sao" dismiss={() => setCopyCode("")}>
      <p>Bản {copyCode} của sách {titleOf(db, copyCode)} sẽ không còn cho mượn. Lịch sử vẫn được giữ lại.</p>
      <button className="primary" disabled={busy} onClick={async () => {
        try {
          await mutate("POST", "/copies/" + encodeURIComponent(copyCode) + "/retire");
          setNotice({text: "Đã ngừng lưu hành bản " + copyCode});
        } catch (failure) { setNotice({text: message(failure), error: true}); }
        setCopyCode("");
      }}>Xác nhận ngừng lưu hành</button>
    </Drawer>}
    {retire && selected && <Drawer title="Ngừng lưu hành đầu sách" dismiss={() => setRetire(false)}><p>{selected.title} sẽ được ẩn khỏi danh mục độc giả. Lịch sử phiếu mượn được giữ lại.</p>
      <button className="primary" disabled={busy} onClick={async () => {
        try {
          await mutate("POST", "/books/" + selected.id + "/retire");
          setNotice({ text: "Đã ngừng lưu hành đầu sách." });
        } catch (failure) { setNotice({ text: message(failure), error: true }); }
        setRetire(false);
      }}>Xác nhận ngừng lưu hành</button></Drawer>}
    {edit && <Drawer title={edit === "copy" ? "Thêm bản sao" : edit === "edit" ? "Sửa đầu sách" : "Thêm đầu sách"} dismiss={() => setEdit(undefined)}>
      <form onSubmit={save}>{edit === "copy" ? <>
        <Control label="Mã vạch"><input name="barcode" required /></Control><Control label="Vị trí kệ"><input name="shelf" required /></Control>
      </> : <>
        <Control label="Nhan đề"><input name="title" defaultValue={edit === "edit" ? selected?.title : ""} required /></Control>
        <Control label="Tác giả"><input name="author" defaultValue={edit === "edit" ? selected?.author : ""} required /></Control>
        <Control label="ISBN"><input name="isbn" defaultValue={edit === "edit" ? selected?.isbn : ""} /></Control>
        <Control label="Thể loại"><input name="genre" defaultValue={edit === "edit" ? selected?.genre : ""} required /></Control>
        <Control label="Mô tả"><textarea name="description" defaultValue={edit === "edit" ? selected?.description : ""} required /></Control>
      </>}{formError && <Feedback notice={{ text: formError, error: true }} />}<button className="primary" type="submit" disabled={busy}>Lưu</button></form>
    </Drawer>}
  </>;
}

function Cards({ db, mutate, busy }: AreaProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(db.readers[0]?.id);
  const [edit, setEdit] = useState<"add" | "edit">();
  const [notice, setNotice] = useState<Notice>();
  const [formError, setFormError] = useState("");
  const reader = db.readers.find(({ id }) => id === selected);
  const rows = db.readers.filter((item) => (!filter || cardStatus(item) === filter) && normalize(item.id + " " + item.name).includes(normalize(query)));
  const loans = db.loans.filter((item) => item.reader === selected);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const current = edit === "edit" ? reader : undefined;
    const record = { id: current?.id ?? value(data, "id").toUpperCase(), name: value(data, "name"), expiry: value(data, "expiry") };
    if (!record.id || !record.name || !record.expiry || (!current && db.readers.some(({ id }) => id === record.id))) { setFormError("Nhập tên, hạn thẻ và mã thẻ duy nhất."); return; }
    try {
      const result = await mutate<{ id: string }>(current ? "PUT" : "POST", current ? "/readers/" + current.id : "/readers",
        current ? record : { ...record, password: data.get("password") });
      setSelected(current?.id ?? result.id);
      setEdit(undefined);
      setNotice({ text: current ? "Đã cập nhật thẻ." : "Đã cấp thẻ mới." });
    } catch (failure) { setFormError(message(failure)); }
  }
  return <>
    <CardsView db={db} rows={rows} reader={reader} loans={loans} busy={busy} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter}
      feedback={<Feedback notice={notice} />} select={setSelected} add={() => { setFormError(""); setEdit("add"); }}
      edit={() => { setFormError(""); setEdit("edit"); }} lock={async () => {
        if (!reader) return;
        try {
          await mutate("PUT", "/readers/" + reader.id + "/lock", { locked: !reader.locked });
          setNotice({ text: reader.locked ? "Đã mở khóa thẻ." : "Đã khóa thẻ. Các phiếu đang mở vẫn có thể nhận trả." });
        } catch (failure) { setNotice({ text: message(failure), error: true }); }
      }} />
    {edit && <Drawer title={edit === "add" ? "Cấp thẻ độc giả" : "Sửa thông tin thẻ"} dismiss={() => setEdit(undefined)}>
      <form onSubmit={save}>
        {edit === "add" && <Control label="Mã thẻ"><input name="id" required /></Control>}
        <Control label="Họ tên"><input name="name" defaultValue={edit === "edit" ? reader?.name : ""} required /></Control>
        <Control label="Ngày hết hạn"><input type="date" name="expiry" defaultValue={edit === "edit" ? reader?.expiry : day(365)} required /></Control>
        {edit === "add" && <Control label="Mật khẩu ban đầu"><input type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required /></Control>}
        {formError && <Feedback notice={{ text: formError, error: true }} />}
        <button className="primary" type="submit" disabled={busy}>Lưu thẻ</button>
      </form>
    </Drawer>}
  </>;
}

