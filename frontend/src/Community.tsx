import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, message, request, type User } from "./api";
import { normalize, type Library } from "./library";
import { BookCover, bookLink } from "./stitch/shared";

type Page<T> = { items: T[]; total: number; page: number; size: number };
type Tag = { id: string; title: string; author: string; active: boolean; verified: boolean;
  availableCount: number; shelves: string[]; average: number | null; count: number; saved: boolean };
type Entry = {
  id: string; version: number; type: string; title: string; body: string; categoryId: string;
  author: string; staff: boolean; mine: boolean; status: string; reason: string; hashtags: string[];
  spoiler: boolean; masked: boolean; allowAiReuse: boolean; parentId: string; postId: string;
  eventStart: string; eventEnd: string; place: string; publishedAt: string; books: Tag[];
  likes: number; helpful: number; comments: number; liked: boolean; bookmarked: boolean; markedHelpful: boolean;
  editing: boolean; featured:boolean; submittedAt:string;
};
type Category = {id: string; name: string; active:boolean};
type Rating = { average: number | null; count: number; myStars: number | null; canRate: boolean };
type Preference = { alias: string; showBadge: boolean; communityOptIn:boolean; personalized:boolean };
const types: Record<string,string> = {
  REVIEW:"Review", REFLECTION:"Cảm nhận", LIST:"Danh sách", TIPS:"Kinh nghiệm",
  ANNOUNCEMENT:"Thông báo", EVENT:"Sự kiện"
};
const statuses: Record<string,string> = {
  HIDDEN:"Đã ẩn", DRAFT:"Bản nháp", PENDING:"Chờ duyệt", PUBLISHED:"Đã đăng", REJECTED:"Bị từ chối"
};

const primary = "min-h-11 rounded-xl bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-container disabled:opacity-50";
const secondary = "min-h-10 rounded-lg bg-secondary-container px-3 py-2 text-primary hover:bg-primary-fixed disabled:opacity-50";
const field = "w-full min-w-0 rounded-xl border-outline-variant bg-surface-container-lowest px-3 py-2 focus:border-primary focus:ring-primary";
const panel = "rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-6";
const date = (value: string) => new Date(value).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",dateStyle:"short",timeStyle:"short"});

function useData<T>(url: string, reload=0) {
  const [state,set] = useState<{url:string; value?: T; error?:string}>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    request<T>("/community"+url,"GET",undefined,controller.signal).then(value => {
      if(!controller.signal.aborted) set({url,value});
    }).catch(error => {
      if(controller.signal.aborted) return;
      if(error instanceof ApiError && error.status===401) location.reload();
      else set({url,error:message(error)});
    });
    return () => controller.abort();
  },[url,reload]);
  return state?.url===url ? state : {url};
}

function Notice({error}:{error?:string}) {
  return error ? <p className="rounded-xl bg-error-container p-3 text-on-error-container" role="alert">{error}</p>
    : <p role="status">Đang tải…</p>;
}

function Pager({data,move}:{data: Page<unknown>; move:(n:number)=>void}) {
  const last = Math.max(1,Math.ceil(data.total/data.size));
  if(last===1 && data.page===1) return null;
  return <nav aria-label="Phân trang" className="flex items-center justify-center gap-4 py-4">
    <button className={secondary} disabled={data.page<=1} onClick={()=>move(data.page-1)}>Trước</button>
    <span>Trang {data.page} / {last}</span>
    <button className={secondary} disabled={data.page>=last} onClick={()=>move(data.page+1)}>Sau</button>
  </nav>;
}

export function CommunitySettings() {
  const [reload,setReload]=useState(0);
  const data=useData<Preference>("/me/preferences",reload);
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    setBusy(true);
    try {
      await request("/community/me/preferences","PUT",{alias:form.get("alias"),showBadge:form.has("showBadge"),communityOptIn:form.has("communityOptIn")});
      setNote("Đã lưu thiết lập.");
      setReload(n=>n+1);
    } catch(e) {setNote(message(e));} finally { setBusy(false); }
  }
  return <section className={panel+" mt-6"}>
    <h2 className="mb-3 text-xl font-semibold">Góc bạn đọc</h2>
    {!data.value ? <Notice error={data.error}/> : <form key={reload} onSubmit={save} className="space-y-3">
      <label className="block">Tên hiển thị<input className={field} name="alias" required minLength={2} maxLength={40} defaultValue={data.value.alias}/></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="showBadge" defaultChecked={data.value.showBadge}/>Hiện huy hiệu Đã mượn và trả trên sách đã gắn</label>
      {data.value.personalized ? <label className="flex items-start gap-2">
        <input name="communityOptIn" type="checkbox" defaultChecked={data.value.communityOptIn}/>
        Dùng lượt đọc và tương tác để gợi ý sách. Tắt tùy chọn sẽ xóa lịch sử đọc bài.
      </label> : <p className="text-sm">Muốn dùng tương tác cộng đồng, hãy <a href="#/lich-su" className="text-primary underline">bật gợi ý theo lịch sử mượn</a> trước.</p>}
      <button className={primary} disabled={busy}>Lưu thiết lập</button>
      {note && <p role="status">{note}</p>}
    </form>}
  </section>;
}

function Stars({count,average}:{count:number;average:number|null}) {
  return <span className="text-sm text-[#71430e]">{count ? "★ "+average+" / 5 · "+count+" đánh giá" : "Chưa có đánh giá"}</span>;
}
export function BookCommunity({id}:{id:string}) {
  const [reload,setReload]=useState(0);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const rating=useData<Rating>("/books/"+encodeURIComponent(id)+"/rating",reload);
  const posts=useData<Page<Entry>>("/posts?bookId="+encodeURIComponent(id)+"&size=3");
  async function rate(stars?: number) {
    setBusy(true);
    setError("");
    try {
      await request("/community/books/"+encodeURIComponent(id)+"/rating",stars?"PUT":"DELETE",stars?{stars}:undefined);
      setReload(n=>n+1);
    } catch(e){setError(message(e));} finally {setBusy(false);}
  }
  return <section className={panel+" mt-6 space-y-3"}>
    <h2 className="text-lg font-semibold">Đánh giá của bạn đọc</h2>
    {rating.value ? <>
      <Stars {...rating.value}/>
      {rating.value.canRate ? <div className="flex flex-wrap items-center gap-1">
        {[1,2,3,4,5].map(n=><button key={n} aria-label={n+" sao"} aria-pressed={rating.value!.myStars===n}
          disabled={busy} className="h-11 w-10 rounded-lg text-xl text-[#a6600c] hover:bg-[#f9edcf]" onClick={()=>rate(n)}>
          {n<=(rating.value!.myStars??0)?"★":"☆"}
        </button>)}
        {rating.value.myStars && <button disabled={busy} className="text-sm text-primary underline" onClick={()=>rate()}>Xóa đánh giá</button>}
      </div> : <p className="text-sm">Bạn có thể đánh giá sau khi trả sách.</p>}
    </> : <Notice error={rating.error}/>}
    {error && <Notice error={error}/>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
      <h2 className="font-semibold">Bài viết về sách này</h2>
      <a className={secondary} href={"#/goc-ban-doc/viet?book="+encodeURIComponent(id)}>Viết review</a>
    </div>
    {posts.value?.items.map(item=><a key={item.id} href={"#/goc-ban-doc/bai/"+item.id} className="block text-primary hover:underline">{item.title}</a>)}
    {posts.value?.total===0 && <p className="text-sm">Chưa có bài viết.</p>}
    {posts.error && <Notice error={posts.error}/>}
  </section>;
}

type Props = { path:string; user:User; db:Library };
let returnPosition: {user:string; path:string; scroll:number} | undefined;
export function resetCommunityPosition() { returnPosition=undefined; }

type Actions = {
  base:string; staff:boolean; busy:boolean; reload:number;
  refresh:()=>void;
  run:(method:string,url:string,body?:object)=>Promise<Entry|undefined>;
};
function Tags({books,actions,post}:{books:Tag[];actions:Actions;post:string}) {
  return <div className="grid gap-3">
    {books.map(book=><div key={book.id} className="flex gap-3 rounded-xl bg-[#edf5ef] p-3">
      <BookCover book={book} className="h-20 w-14 shrink-0 rounded-md object-cover"/>
      <div className="min-w-0 flex-1 space-y-1 break-words">
        <div className="flex flex-wrap items-center gap-2">
          <strong>{book.title}</strong>
          {book.verified && <span className="rounded-full bg-[#f9edcf] px-2 py-1 text-xs font-medium text-[#71430e]">✓ Đã mượn và trả</span>}
        </div>
        <p className="text-sm">{book.author}</p>
        <Stars {...book}/>
        <p className="text-sm font-medium text-primary">{!book.active ? "Ngừng lưu hành" : book.availableCount ?
          "Còn "+book.availableCount+" bản · Kệ "+book.shelves.join(", ") : "Hết bản"}</p>
        <div className="flex flex-wrap gap-3 text-sm text-primary">
          {book.active && <a className="py-2 underline" href={actions.staff ? "#/thu-thu/danh-muc?book="+encodeURIComponent(book.id)
            : bookLink(book)+"?from="+encodeURIComponent("/goc-ban-doc/bai/"+post)}>Xem sách</a>}
          {!actions.staff && (book.active||book.saved) && <button className="py-2 underline" disabled={actions.busy}
            onClick={()=>actions.run("PUT","/books/"+encodeURIComponent(book.id)+"/wishlist",{enabled:!book.saved})}>
            {book.saved?"Bỏ lưu sách":"Lưu để đọc"}
          </button>}
        </div>
      </div>
    </div>)}
  </div>;
}
function Content({entry,actions,full,privateView=false}:{entry:Entry;actions:Actions;full:boolean;privateView?:boolean}) {
  const target=actions.base+"/bai/"+(entry.postId||entry.id);
  return <>
    <div className="flex flex-wrap items-center gap-2 text-sm text-on-surface-variant">
      <span className="font-semibold text-primary">{entry.author}</span>
      {entry.staff && <span>Thủ thư</span>}
      {entry.featured && <span className="font-medium text-[#71430e]">★ Nổi bật</span>}
      {entry.publishedAt && <span>{date(entry.publishedAt)}</span>}
      {privateView && <span className="rounded-full bg-[#f9edcf] px-2 py-1 text-[#71430e]">{statuses[entry.status]}</span>}
    </div>
    {entry.status==="HIDDEN" && entry.masked ? null : entry.masked ? <a className="block text-primary underline" href={"#"+target}>Có thể tiết lộ tình tiết · Xem bài</a> : <>
      {!entry.postId && <h2 className="break-words text-xl font-semibold leading-snug sm:text-2xl">
        {full ? entry.title || "Chưa có tiêu đề" : <a href={"#"+target} className="hover:text-primary">{entry.title}</a>}
      </h2>}
      {entry.eventStart && <p className="text-sm">{date(entry.eventStart)} {entry.eventEnd && " – "+date(entry.eventEnd)} · {entry.place}</p>}
      <p className={"whitespace-pre-line break-words leading-relaxed "+(full?"":"line-clamp-3")}>{entry.body}</p>
      {!!entry.hashtags.length && <p className="break-words text-sm text-primary">{entry.hashtags.map(tag=>"#"+tag).join(" ")}</p>}
      <Tags books={entry.books} actions={actions} post={entry.postId||entry.id}/>
    </>}
    {entry.reason && <p role="status" className="text-error">{entry.reason}</p>}
  </>;
}
function Interactions({entry,actions}:{entry:Entry;actions:Actions}) {
  const path=(entry.postId?"/comments/":"/posts/")+entry.id;
  const toggle=(kind:string,enabled:boolean)=>actions.run("PUT",path+"/"+kind,{enabled});
  return <div className="flex flex-wrap items-center gap-2 border-t border-outline-variant pt-3 text-sm">
    <button className={secondary} disabled={actions.busy} aria-pressed={entry.liked} onClick={()=>toggle("like",!entry.liked)}>
      {entry.liked?"♥ Đã thích":"♡ Thích"} · {entry.likes}
    </button>
    {entry.postId ? <button className={secondary} disabled={actions.busy||entry.mine} aria-pressed={entry.markedHelpful}
      onClick={()=>toggle("helpful",!entry.markedHelpful)}>{entry.markedHelpful?"Đã đánh dấu":"Hữu ích"} · {entry.helpful}</button>
      : <>
        <a className="px-2 py-2 text-primary" href={"#"+actions.base+"/bai/"+entry.id}>{entry.comments} bình luận</a>
        <button className={secondary} disabled={actions.busy} aria-pressed={entry.bookmarked}
          onClick={()=>toggle("bookmark",!entry.bookmarked)}>{entry.bookmarked?"Bỏ lưu bài":"Lưu bài"}</button>
      </>}
    {!entry.mine && <ReportForm entry={entry} actions={actions}/>}
    {actions.staff && !entry.postId && <button className={secondary} disabled={actions.busy}
      onClick={()=>toggle("featured",!entry.featured)}>{entry.featured?"Bỏ nổi bật":"Chọn nổi bật"}</button>}
    {entry.mine && <a className="px-2 py-2 text-primary underline" href={"#"+actions.base+(entry.postId?"/binh-luan":"/cua-toi")}>Quản lý</a>}
  </div>;
}

function OwnerActions({entry,actions}:{entry:Entry;actions:Actions}) {
  const path=(entry.postId?"/comments/":"/posts/")+entry.id;
  const version=entry.version;
  return <div className="flex flex-wrap items-center gap-2">
    {entry.status!=="PENDING" && entry.status!=="HIDDEN" && <a className={secondary} href={"#"+actions.base+(entry.postId?"/sua-binh-luan/":"/sua/")+entry.id}>Chỉnh sửa</a>}
    {entry.status==="DRAFT" && <button className={primary} disabled={actions.busy}
      onClick={()=>actions.run("POST",path+"/submit",{version})}>Gửi duyệt</button>}
    {entry.status==="PENDING" && !entry.postId && <button className={secondary} disabled={actions.busy}
      onClick={()=>actions.run("POST",path+"/withdraw",{version})}>Rút bài</button>}
    {entry.status==="PUBLISHED" && <a href={"#"+actions.base+"/bai/"+(entry.postId||entry.id)} className="text-primary underline">Xem bài</a>}
    {entry.allowAiReuse && <button className="text-sm text-primary underline" disabled={actions.busy}
      onClick={()=>actions.run("PUT",path+"/ai-reuse",{version,enabled:false})}>Thu hồi quyền dùng cho AI</button>}
    {entry.editing && entry.publishedAt && <PublishedReuse entry={entry} actions={actions}/>}
    <button className="px-2 py-2 text-error underline" disabled={actions.busy} onClick={()=>{
      if(window.confirm("Xóa nội dung này cùng các phản hồi liên quan?")) void actions.run("DELETE",path+"?version="+version);
    }}>Xóa</button>
  </div>;
}

function Decision({entry,actions}:{entry:Entry;actions:Actions}) {
  const [reason,setReason]=useState("");
  const [spoiler,setSpoiler]=useState(entry.spoiler);
  const canApprove=!entry.mine || ["EVENT","ANNOUNCEMENT"].includes(entry.type);
  const decide=(action:string)=>actions.run("POST","/moderation/"+(entry.postId?"comment":"post")+"/"+entry.id+"/decision",
    {action,reason,spoiler,version:entry.version});
  return <div className="space-y-3 border-t border-outline-variant pt-4">
    <History entry={entry} reload={actions.reload}/>
    {entry.status==="HIDDEN" && <button className={primary} disabled={actions.busy} onClick={()=>decide("RESTORE")}>Khôi phục bản đã duyệt</button>}
    {entry.status==="PUBLISHED" && <>
      <label className="block">Lý do ẩn<textarea className={field} value={reason} onChange={e=>setReason(e.target.value)} maxLength={500}/></label>
      <button className={secondary} disabled={actions.busy||!reason.trim()} onClick={()=>decide("HIDE")}>Ẩn nội dung</button>
    </>}
    {entry.status==="PENDING" && <>
    {entry.postId && <a href={"#"+actions.base+"/bai/"+entry.postId} className="text-primary underline">Xem bài gốc</a>}
    <label className="flex items-center gap-2"><input type="checkbox" checked={spoiler} disabled={entry.spoiler}
      onChange={event=>setSpoiler(event.target.checked)}/>Cảnh báo tiết lộ nội dung</label>
    <label className="block">Lý do từ chối<textarea className={field} value={reason} onChange={event=>setReason(event.target.value)} maxLength={500}/></label>
    {!canApprove && <p className="text-sm">Cần thủ thư khác duyệt nội dung của bạn.</p>}
    <div className="flex gap-3">
      <button className={primary} disabled={!canApprove||actions.busy} onClick={()=>decide("APPROVE")}>Duyệt</button>
      <button className={secondary} disabled={!reason.trim()||actions.busy} onClick={()=>decide("REJECT")}>Từ chối</button>
    </div></>}
  </div>;
}

function Feed({actions,scope,categories}:{actions:Actions;scope:string;categories:Category[]}) {
  const [page,setPage]=useState(1);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState({q:"",type:"",categoryId:"",featured:"false",kind:"",status:"PENDING"});
  const url=scope==="feed"?"/posts":scope==="queue"?"/moderation/queue":"/me/"+scope;
  const list=useData<Page<Entry>>(url+"?"+new URLSearchParams({...filter,page:String(page)}),actions.reload);
  useEffect(()=>{ if(list.value && page>1 && !list.value.items.length) setPage(page-1); },[list.value,page]);
  const update=(patch:Partial<typeof filter>)=>{setFilter({...filter,...patch});setPage(1);};
  return <>
    {scope==="queue" && <div className="grid gap-2 sm:grid-cols-3">
      <select className={field} aria-label="Trạng thái" value={filter.status} onChange={e=>update({status:e.target.value})}>
        {Object.entries(statuses).filter(([key])=>key!=="DRAFT").map(([key,text])=><option key={key} value={key}>{text}</option>)}
      </select>
      <select className={field} aria-label="Nội dung" value={filter.kind} onChange={e=>update({kind:e.target.value})}>
        <option value="">Tất cả</option><option value="post">Bài viết</option><option value="comment">Bình luận</option>
      </select>
      <button className={secondary} onClick={actions.refresh}>Làm mới</button>
    </div>}
    {scope==="feed" && <div className="flex gap-2">
      {["Mới nhất","Nổi bật"].map((label,i)=><button key={label} className={filter.featured===String(!!i)?primary:secondary}
        aria-pressed={filter.featured===String(!!i)} onClick={()=>update({featured:String(!!i)})}>{label}</button>)}
    </div>}
    {scope==="feed" && <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]" onSubmit={event=>{
      event.preventDefault();update({q:query.trim()});
    }}>
      <input className={field} type="search" placeholder="Tìm bài, hashtag hoặc tên sách" aria-label="Tìm bài" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select className={field} aria-label="Loại bài" value={filter.type} onChange={e=>update({type:e.target.value})}>
        <option value="">Mọi loại bài</option>{Object.entries(types).map(([key,label])=><option value={key} key={key}>{label}</option>)}
      </select>
      <select className={field} aria-label="Chuyên mục" value={filter.categoryId} onChange={e=>update({categoryId:e.target.value})}>
        <option value="">Mọi chuyên mục</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className={primary}>Tìm bài</button>
    </form>}
    {!list.value ? <Notice error={list.error}/> : <>
      {!list.value.total && <div className={panel+" text-center"}>
        <p>{scope==="queue"?"Không có nội dung phù hợp.":scope==="feed"?"Chưa có bài viết phù hợp.":"Chưa có nội dung ở đây."}</p>
        {scope==="feed" && <a href={"#"+actions.base+"/viet"} className="mt-3 inline-block text-primary underline">Chia sẻ một cuốn sách bạn thích</a>}
      </div>}
      {list.value.items.map(entry=><article key={entry.id+"-"+entry.version} className={panel+" space-y-4"}>
        <div className="flex items-center gap-2 text-sm font-medium text-[#71430e]">
          {entry.postId?"Bình luận":types[entry.type]}{entry.categoryId && " · "+categories.find(c=>c.id===entry.categoryId)?.name}
        </div>
        {scope==="queue" && entry.submittedAt && <p className="text-sm">Gửi lúc {date(entry.submittedAt)} · Bản {entry.version}</p>}
        <Content entry={entry} actions={actions} full={scope==="queue"||scope==="comments"} privateView={scope!=="feed"&&scope!=="bookmarks"}/>
        {scope==="queue" ? <Decision entry={entry} actions={actions}/> : scope==="posts"||scope==="comments"
          ? <OwnerActions entry={entry} actions={actions}/> : <Interactions entry={entry} actions={actions}/>}
      </article>)}
      <Pager data={list.value} move={n=>{setPage(n);window.scrollTo(0,0);}}/>
    </>}
  </>;
}

function BookPicker({db,ids,setIds,limit}:{db:Library;ids:string[];setIds:(ids:string[])=>void;limit:number}) {
  const [search,setSearch]=useState("");
  const key=normalize(search.replace(/^@/,""));
  const matches=db.books.filter(book=>book.active && !ids.includes(book.id) &&
    normalize([book.title,book.author,book.isbn].join(" ")).includes(key)).slice(0,6);
  return <div className="space-y-2">
    <label className="block">Gắn sách ({ids.length}/{limit})
      <input aria-label="Gắn sách" className={field} placeholder="@Tên sách, tác giả hoặc ISBN" value={search}
        disabled={ids.length>=limit} onChange={e=>setSearch(e.target.value)}/>
    </label>
    {!!search && <div className="rounded-lg border border-outline-variant">
      {matches.map(book=><button type="button" className="block w-full break-words p-3 text-left hover:bg-secondary-container"
        key={book.id} onClick={()=>{setIds([...ids,book.id]);setSearch("");}}>{book.title} · {book.author} {book.isbn}</button>)}
      {!matches.length && <p className="p-3">Không tìm thấy sách phù hợp.</p>}
    </div>}
    <div className="flex flex-wrap gap-2">{ids.map(id=><button key={id} type="button" className={secondary+" break-all"}
      onClick={()=>setIds(ids.filter(value=>value!==id))}>{db.books.find(b=>b.id===id)?.title??"Sách ngừng lưu hành"} ×</button>)}</div>
  </div>;
}
function Editor({db,actions,categories,entry,post,parent,initialBook,onSent}:{
  db:Library; actions:Actions; categories:Category[]; entry?:Entry; post?:string; parent?:string; initialBook?:string; onSent?:()=>void;
}) {
  const comment=!!post;
  const [type,setType]=useState(entry?.type??(initialBook?"REVIEW":"REFLECTION"));
  const [ids,setIds]=useState(entry?.books.map(b=>b.id)??(initialBook?[initialBook]:[]));
  const [body,setBody]=useState(entry?.body??"");
  const [title,setTitle]=useState(entry?.title??"");
  const [hashtags,setHashtags]=useState(entry?.hashtags.join(" ")??"");
  const [dirty,setDirty]=useState(false);
  const [version,setVersion]=useState(entry?.version);
  const [savedId,setSavedId]=useState(entry?.id);
  useEffect(()=>{
    if(!dirty) return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    const leaving=(event:MouseEvent)=>{
      if(event.target instanceof Element && event.target.closest("a[href]") && !window.confirm("Rời trang và bỏ thay đổi chưa lưu?")) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload",warn);
    document.addEventListener("click",leaving,true);
    return ()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("click",leaving,true);};
  },[dirty]);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element=event.currentTarget;
    const form=new FormData(element);
    const draft=(event.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="draft";
    const value=(key:string)=>String(form.get(key)??"");
    const payload={
      version,type,title:value("title"),body,bookIds:ids,categoryId:value("categoryId")||null,
      hashtags:value("hashtags").split(/[\s,]+/).filter(Boolean),spoiler:form.has("spoiler"),allowAiReuse:form.has("allowAiReuse"),
      parentId:parent??entry?.parentId,place:value("place"),
      eventStart:value("start")?value("start")+":00+07:00":null,eventEnd:value("end")?value("end")+":00+07:00":null
    };
    const route=savedId ? (comment?"/comments/":"/posts/")+savedId : comment?"/posts/"+post+"/comments":"/posts";
    const saved=await actions.run(savedId?"PUT":"POST",route,payload);
    if(!saved) return;
    setVersion(saved.version);
    setSavedId(saved.id);
    setDirty(false);
    if(!comment && !draft && !await actions.run("POST","/posts/"+saved.id+"/submit",{version:saved.version})) return;
    if(onSent){setBody("");setIds([]);setSavedId(undefined);setVersion(undefined);element.reset();onSent();}
    else location.hash=actions.base+(comment?"/binh-luan":"/cua-toi");
  }
  return <form className={panel+" space-y-4"} onSubmit={submit} onChange={()=>setDirty(true)}>
    <h2 className="text-xl font-semibold">{comment?parent?"Trả lời":"Bình luận":entry?"Chỉnh sửa bài":"Viết bài"}</h2>
    {!comment && <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Loại bài<select className={field} value={type} disabled={!!entry} onChange={e=>setType(e.target.value)}>
          {Object.entries(types).filter(([key])=>actions.staff||!["EVENT","ANNOUNCEMENT"].includes(key)).map(([key,label])=>
            <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Chuyên mục<select className={field} name="categoryId" defaultValue={entry?.categoryId??categories.find(c=>c.active)?.id??""}>
          <option value="">Chọn chuyên mục</option>
          {categories.filter(c=>c.active||c.id===entry?.categoryId).map(c=><option key={c.id} disabled={!c.active} value={c.id}>{c.name}{!c.active?" · Ngừng dùng":""}</option>)}</select></label>
      </div>
      <label className="block">Tiêu đề<input name="title" className={field} maxLength={150} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      {type==="EVENT" && <div className="grid gap-3 sm:grid-cols-2">
        {["start","end"].map(key=><label key={key}>{key==="start"?"Bắt đầu":"Kết thúc"}
          <input type="datetime-local" name={key} className={field} defaultValue={
            (key==="start"?entry?.eventStart:entry?.eventEnd)?.slice(0,16)}/></label>)}
        <label className="sm:col-span-2">Địa điểm<input className={field} name="place" maxLength={250} defaultValue={entry?.place}/></label>
      </div>}
    </>}
    <label className="block">Nội dung<textarea className={field} rows={comment?3:9} name="body" value={body}
      onChange={e=>setBody(e.target.value)} maxLength={comment?2000:20000} required={comment}/></label>
    <p className="text-sm text-on-surface-variant">{body.length} / {comment?2000:20000} ký tự
      {!comment && " · Gửi duyệt cần ít nhất 50 ký tự và tiêu đề từ 5 ký tự."}</p>
    {!comment && <Assistant body={body} title={title} hashtags={hashtags} version={version??0}
      apply={(task,value)=>{setDirty(true);
        if(task==="TITLE") setTitle(value);
        if(task==="HASHTAGS") setHashtags(value);
        if(task==="SPELLING") setBody(value);
      }}/>}
    <BookPicker db={db} ids={ids} setIds={next=>{setIds(next);setDirty(true);}} limit={comment?3:type==="REVIEW"?1:10}/>
    {!comment && <label className="block">Hashtag<input className={field} name="hashtags" value={hashtags} onChange={e=>setHashtags(e.target.value)}
      placeholder="#vanhoc #tinhban" /></label>}
    <label className="flex items-center gap-2"><input type="checkbox" name="spoiler" defaultChecked={entry?.spoiler}/>Có tiết lộ tình tiết</label>
    <label className="flex items-start gap-2"><input type="checkbox" name="allowAiReuse" defaultChecked={false}/>
      Cho phép dùng nội dung này để tổng hợp ý kiến và gợi ý sách bằng AI</label>
    <div className="flex flex-wrap gap-3">
      <button className={primary} disabled={actions.busy} value="send">{comment?"Gửi bình luận":"Gửi duyệt"}</button>
      {!comment && <button className={secondary} disabled={actions.busy} value="draft">Lưu nháp</button>}
    </div>
  </form>;
}

function Thread({id,actions,db}:{id:string;actions:Actions;db:Library}) {
  const [opened,setOpened]=useState<string[]>([]);
  const [parent,setParent]=useState<string>();
  const [page,setPage]=useState(1);
  const revealed=opened.includes(id);
  const post=useData<Entry>("/posts/"+id+(revealed?"/reveal":""),actions.reload);
  const comments=useData<Page<Entry>>(post.value&&!post.value.masked?"/posts/"+id+"/comments?page="+page+"&reveal="+revealed:"",actions.reload);
  const reply=useRef<HTMLDivElement>(null);
  const prefs=useData<Preference>(actions.staff?"":"/me/preferences",actions.reload);
  useEffect(()=>{
    if(!prefs.value?.communityOptIn || !post.value || post.value.masked) return;
    const controller=new AbortController();
    let timer=0;
    const start=()=>{
      window.clearTimeout(timer);
      if(document.visibilityState==="visible") timer=window.setTimeout(()=>{
        if(document.visibilityState==="visible") void request("/community/posts/"+id+"/read","PUT",undefined,controller.signal).catch(()=>{});
      },10000);
    };
    start();
    document.addEventListener("visibilitychange",start);
    return ()=>{controller.abort();window.clearTimeout(timer);document.removeEventListener("visibilitychange",start);};
  },[id,post.value?.masked,prefs.value?.communityOptIn]);
  const reveal=(key:string)=>setOpened(prev=>prev.includes(key)?prev.filter(x=>x!==key):[...prev,key]);
  if(!post.value) return <Notice error={post.error}/>;
  const entry=post.value;
  return <>
    <a className="text-primary underline" href={"#"+actions.base}>← Góc bạn đọc</a>
    <article className={panel+" space-y-4"}>
      {entry.masked ? <button className={secondary} onClick={()=>reveal(id)}>Có thể tiết lộ tình tiết · Xem nội dung</button> : <>
        {revealed && <button className={secondary} onClick={()=>reveal(id)}>Che nội dung</button>}
        <Content entry={entry} actions={actions} full/>
        <Interactions entry={entry} actions={actions}/>
      </>}
    </article>
    {!entry.masked && <>
      <h2 className="text-xl font-semibold">Bình luận</h2>
      {comments.value?.items.map(item=><Comment key={item.id+"-"+item.version} item={item} actions={actions}
        reply={()=>{setParent(item.id);reply.current?.scrollIntoView({block:"center"});}}/>)}
      {comments.error && <Notice error={comments.error}/>}
      {comments.value && <Pager data={comments.value} move={setPage}/>}
      <div ref={reply}>
        {parent && <button className="mb-2 text-primary underline" onClick={()=>setParent(undefined)}>Hủy trả lời</button>}
        <Editor key={parent??"root"} actions={actions} db={db} categories={[]} post={id} parent={parent} onSent={()=>setParent(undefined)}/>
      </div>
    </>}
  </>;
}
function Comment({item,actions,reply}:{item:Entry;actions:Actions;reply:()=>void}) {
  const [show,setShow]=useState(false);
  const data=useData<Entry>(show?"/comments/"+item.id+"/reveal":"",actions.reload);
  const entry=data.value??item;
  return <article className={panel+" space-y-3 "+(item.parentId?"ml-4 sm:ml-10":"")}>
    {entry.masked ? <button className={secondary} onClick={()=>setShow(true)}>Có thể tiết lộ tình tiết · Xem nội dung</button> : <>
      {show && <button className={secondary} onClick={()=>setShow(false)}>Che nội dung</button>}
      <Content entry={entry} actions={actions} full/>
      <Interactions entry={entry} actions={actions}/>
      {!item.parentId && <button className="text-primary underline" onClick={reply}>Trả lời</button>}
    </>}
    {data.error && <Notice error={data.error}/>}
  </article>;
}

export function Community({path,user,db}:Props) {
  const staff=user.role==="staff";
  const base=staff?"/thu-thu/goc-ban-doc":"/goc-ban-doc";
  const [reload,setReload]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const pending=useRef(false);
  const route=path.split("?")[0].slice(base.length).split("/");
  const [view,id]=route.slice(1);
  const edit=view==="sua"||view==="sua-binh-luan";
  const source=useData<Entry>(edit?"/me/"+(view==="sua"?"posts":"comments")+"/"+id:"");
  const categories=useData<Category[]>("/categories",reload);
  const [section,setSection]=useState("queue");
  const scope=path==="/thu-thu/kiem-duyet"?"queue":({ "cua-toi":"posts","binh-luan":"comments","da-luu":"bookmarks" } as Record<string,string>)[view]??"feed";
  async function run(method:string,url:string,body?:object) {
    if(pending.current) return;
    setError("");setNotice("");pending.current=true;setBusy(true);
    try {
      const result=await request<Entry>("/community"+url,method,body);
      setReload(n=>n+1);
      if(url==="/reports") setNotice("Đã gửi báo cáo cho thủ thư.");
      if(result?.status==="PENDING") setNotice("Nội dung đã được gửi cho thủ thư duyệt.");
      if(staff && (url.startsWith("/moderation/") || method==="DELETE" || url.endsWith("/submit") || url.endsWith("/withdraw")))
        window.dispatchEvent(new Event("community-queue"));
      return result;
    } catch(e) {
      if(e instanceof ApiError && e.status===401) location.reload();
      setError(message(e));
    } finally {pending.current=false;setBusy(false);}
  }
  const actions={base,staff,busy,reload,run,refresh:()=>setReload(n=>n+1)};
  const pageRef=useRef<HTMLElement>(null);
  useEffect(()=>{
    const state=returnPosition;
    if(state && state.path===path && state.user===user.username) {
      const main=pageRef.current;
      const restore=()=>{
        if(!main?.querySelector("article")) return;
        requestAnimationFrame(()=>window.scrollTo(0,state.scroll));
        returnPosition=undefined;
        observer.disconnect();
      };
      const observer=new MutationObserver(restore);
      if(main) observer.observe(main,{childList:true,subtree:true});
      restore();
      return ()=>observer.disconnect();
    }
  },[path,user.username]);
  const tabs=[["","Mới nhất"],["/cua-toi","Bài của tôi"],["/binh-luan","Bình luận của tôi"],["/da-luu","Đã lưu"]];
  return <main ref={pageRef} className="mx-auto max-w-4xl space-y-5 px-4 py-6 pb-28 sm:px-8"
    onClickCapture={event=>{
      if(event.target instanceof Element && event.target.closest('a[href^="#/sach/"]'))
        returnPosition={user:user.username,path,scroll:window.scrollY};
    }}>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">Góc bạn đọc</h1>
      <a className={primary} href={"#"+base+"/viet"}>+ Viết bài</a>
    </header>
    <nav aria-label="Góc bạn đọc" className="flex flex-wrap items-center gap-1 text-sm">
      {tabs.map(([url,label])=><a key={url} href={"#"+base+url} aria-current={path===base+url?"page":undefined}
        className="rounded-lg px-3 py-2 text-primary aria-[current=page]:bg-secondary-container">{label}</a>)}
      {staff && <a href="#/thu-thu/kiem-duyet" className="rounded-lg px-3 py-2 text-primary aria-[current=page]:bg-secondary-container"
        aria-current={scope==="queue"?"page":undefined}>Chờ duyệt</a>}
    </nav>
    {error && <Notice error={error}/>}
    {notice && <p role="status" className="rounded-xl bg-secondary-container p-3 text-primary">{notice}</p>}
    {scope==="queue" && <div className="flex flex-wrap gap-2">
      {[["queue","Nội dung"],["reports","Báo cáo"],["categories","Chuyên mục"]].map(([key,label])=>
        <button key={key} className={section===key?primary:secondary} onClick={()=>setSection(key)}>{label}</button>)}
    </div>}
    {!categories.value ? <Notice error={categories.error}/> : scope==="queue" && section==="reports" ? <Reports actions={actions}/>
      : scope==="queue" && section==="categories" ? <Categories categories={categories.value} actions={actions}/>
      : view==="bai" && id ? <Thread actions={actions} id={id} db={db}/>
      : edit && !source.value ? <Notice error={source.error}/>
      : edit||view==="viet" ? <Editor db={db} actions={actions} categories={categories.value} entry={source.value}
          post={source.value?.postId} initialBook={new URLSearchParams(path.split("?")[1]).get("book")??undefined}/>
      : <Feed key={scope} actions={actions} scope={scope} categories={categories.value}/>}
    {scope==="feed" && !view && <CommunitySettings/>}
  </main>;
}

function PublishedReuse({entry,actions}:{entry:Entry;actions:Actions}) {
  const url=(entry.postId?"/comments/":"/posts/")+entry.id;
  const current=useData<Entry>(url+"/reveal",actions.reload);
  return current.value?.allowAiReuse ? <button className="text-sm text-primary underline" disabled={actions.busy}
    onClick={()=>actions.run("PUT",url+"/ai-reuse",{version:current.value?.version,enabled:false})}>
    Thu hồi quyền AI của bản đã đăng
  </button> : null;
}

const reasons:Record<string,string>={SPAM:"Spam",ABUSE:"Xúc phạm",PERSONAL_DATA:"Thông tin cá nhân",SPOILER:"Tiết lộ tình tiết",OTHER:"Khác"};

function ReportForm({entry,actions}:{entry:Entry;actions:Actions}) {
  const [open,setOpen]=useState(false);
  const [reason,setReason]=useState("SPAM");
  const [detail,setDetail]=useState("");
  if(!open) return <button className="py-2 text-primary underline" onClick={()=>setOpen(true)}>Báo cáo</button>;
  return <form className="w-full space-y-2" onSubmit={async e=>{
    e.preventDefault();
    const result=await actions.run("POST","/reports",{targetId:entry.id,targetType:entry.postId?"comment":"post",reason,detail});
    if(result){setOpen(false);setDetail("");}
  }}>
    <label>Lý do<select className={field} value={reason} onChange={e=>setReason(e.target.value)}>
      {Object.entries(reasons).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>Mô tả<textarea className={field} value={detail} onChange={e=>setDetail(e.target.value)} maxLength={500} required={reason==="OTHER"}/></label>
    <div className="flex gap-2"><button className={primary} disabled={actions.busy}>Gửi báo cáo</button>
      <button className={secondary} type="button" onClick={()=>setOpen(false)}>Hủy</button></div>
  </form>;
}

function History({entry,reload}:{entry:Entry;reload:number}) {
  const [open,setOpen]=useState(false);
  const url="/moderation/"+(entry.postId?"comment":"post")+"/"+entry.id;
  const data=useData<{history:{version:number;actor:string;action:string;reason:string;decidedAt:string}[]}>(open?url:"",reload);
  const labels:Record<string,string>={APPROVE:"Duyệt",REJECT:"Từ chối",HIDE:"Ẩn",RESTORE:"Khôi phục",FEATURE:"Chọn nổi bật",
    UNFEATURE:"Bỏ nổi bật",ACTIONED:"Xử lý báo cáo",DISMISSED:"Bác báo cáo"};
  return <details onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer text-primary">Lịch sử xử lý</summary>
    {open && (!data.value ? <Notice error={data.error}/> : <ol className="space-y-2 py-2 text-sm">
      {!data.value.history.length && <li>Chưa có quyết định.</li>}
      {data.value.history.map((item,index)=><li key={index} className="break-words">
        {date(item.decidedAt)} · {item.actor} · {labels[item.action]} · Bản {item.version} {item.reason && " · "+item.reason}
      </li>)}
    </ol>)}
  </details>;
}

type Report={id:string;entry:Entry;reason:string;detail:string;status:string;resolution:string};
function Reports({actions}:{actions:Actions}) {
  const [status,setStatus]=useState("OPEN");
  const [page,setPage]=useState(1);
  const data=useData<Page<Report>>("/moderation/reports?status="+status+"&page="+page,actions.reload);
  useEffect(()=>{if(page>1 && data.value && !data.value.items.length) setPage(page-1);},[data.value,page]);
  return <>
    <select className={field} aria-label="Trạng thái báo cáo" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>
      <option value="OPEN">Chờ xử lý</option><option value="ACTIONED">Đã xử lý</option><option value="DISMISSED">Đã bác</option>
    </select>
    {!data.value?<Notice error={data.error}/>:<>
      {!data.value.total && <p>Không có báo cáo phù hợp.</p>}
      {data.value.items.map(report=><article key={report.id} className={panel+" space-y-3"}>
        <h2 className="font-semibold text-error">{reasons[report.reason]} · Bản {report.entry.version}</h2>
        <p className="break-words">{report.detail}</p>
        <Content entry={report.entry} actions={actions} full privateView/>
        <History entry={report.entry} reload={actions.reload}/>
        {report.status==="OPEN" && !report.entry.mine ? <form className="space-y-2" onSubmit={e=>{
          e.preventDefault();
          const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
          void actions.run("POST","/moderation/report/"+report.id+"/decision",
            {action,version:report.entry.version,reason:new FormData(e.currentTarget).get("reason")});
        }}>
          <label>Lý do xử lý<textarea name="reason" className={field} required maxLength={500}/></label>
          <div className="flex flex-wrap gap-2">
            <button value="DISMISSED" className={secondary} disabled={actions.busy}>Bác báo cáo</button>
            <button value="ACTIONED" className={primary} disabled={actions.busy}>{report.entry.status==="HIDDEN"?"Xác nhận đã xử lý":"Ẩn và xử lý"}</button>
          </div>
        </form> : <p>{report.resolution||"Cần thủ thư khác xử lý nội dung của bạn."}</p>}
      </article>)}
      <Pager data={data.value} move={setPage}/>
    </>}
  </>;
}

function Categories({categories,actions}:{categories:Category[];actions:Actions}) {
  return <div className={panel+" space-y-3"}>
    <h2 className="text-xl font-semibold">Quản lý chuyên mục</h2>
    {[...categories,null].map(category=><form key={category?.id??"new"} className="flex flex-wrap items-center gap-3" onSubmit={async e=>{
      e.preventDefault();
      const form=e.currentTarget;
      const data=new FormData(form);
      await actions.run(category?"PUT":"POST","/categories"+(category?"/"+category.id:""),
        {name:data.get("name"),active:data.has("active")});
      if(!category) form.reset();
    }}>
      <input className={field+" flex-1"} name="name" required maxLength={80} aria-label="Tên chuyên mục" placeholder={category?"Tên chuyên mục":"Tên chuyên mục mới"} defaultValue={category?.name}/>
      <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={category?.active??true}/>Hoạt động</label>
      <button className={secondary} disabled={actions.busy}>{category?"Lưu":"Thêm"}</button>
    </form>)}
  </div>;
}

const tasks:Record<string,string>={SPELLING:"Chính tả",TITLE:"Tiêu đề",EXCERPT:"Đoạn giới thiệu",HASHTAGS:"Hashtag"};
function Assistant({body,title,hashtags,version,apply}:{
  body:string;title:string;hashtags:string;version:number;apply:(task:string,value:string)=>void
}) {
  const [result,setResult]=useState<{task:string;key:string;items:string[]}>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const key=JSON.stringify([body,title,hashtags,version]);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function suggest(task:string) {
    setBusy(true);setError("");setResult(undefined);
    controller.current=new AbortController();
    const signal=AbortSignal.any([controller.current.signal,AbortSignal.timeout(8000)]);
    try {
      const data=await request<{version:number;suggestions:string[]}>("/community/assistant","POST",{task,text:body,version},signal);
      if(data.version===version) setResult({task,key,items:data.suggestions});
    } catch(e) {
      if(!controller.current.signal.aborted) setError(message(e)+" Bạn vẫn có thể lưu bài.");
    } finally {setBusy(false);}
  }
  return <section className="space-y-2 rounded-xl bg-surface-container-low p-3">
    <h3 className="font-semibold text-primary">Trợ lý biên tập</h3>
    <div className="flex flex-wrap gap-2">
      {Object.entries(tasks).map(([task,label])=><button type="button" className={secondary} disabled={busy||!body.trim()}
        key={task} onClick={()=>suggest(task)}>{label}</button>)}
    </div>
    {busy && <p role="status">Đang tạo đề xuất…</p>}
    {error && <p role="alert">{error}</p>}
    {result && (result.key!==key ? <p>Bản thảo đã thay đổi. Hãy tạo lại đề xuất.</p> : <div className="space-y-2">
      <p className="text-sm">{tasks[result.task]} · Kiểm tra trước khi áp dụng</p>
      {(result.task==="HASHTAGS"?[result.items.map(tag=>"#"+tag).join(" ")]:result.items).map(value=>
        <div className="space-y-1 break-words" key={value}>
          <p className="whitespace-pre-wrap">{value}</p>
          {result.task==="EXCERPT" ? <button type="button" className={secondary} onClick={async ()=>{
            try {await navigator.clipboard.writeText(value);setError("");}
            catch {setError("Hãy chọn và sao chép đoạn giới thiệu thủ công.");}
          }}>Sao chép</button>
            : <button type="button" className={primary} onClick={()=>{apply(result.task,value);setResult(undefined);}}>Áp dụng</button>}
        </div>)}
    </div>)}
  </section>;
}
