import { useEffect, useState, type ReactNode } from "react";
import { request } from "../api";

// Top and bottom navigation from the Stitch reader catalog exports.
// Sidebar from the Stitch circulation counter export.
type AccountProps = {
  unread: number;
  username: string;
  busy: boolean;
  refresh: () => void;
  logout: () => void;
};
type ShellProps = { path: string; account: AccountProps; children: ReactNode };

function Account({
  username,
  busy,
  refresh,
  logout,
  opensUp, reader,
}: AccountProps & { opensUp?: boolean; reader?: boolean }) {
  return (
    <details className="relative text-label-sm text-on-surface-variant">
      <summary className="cursor-pointer max-w-28 truncate rounded-lg px-3 py-2 hover:bg-surface-container-low">
        {username}
      </summary>
      <div
        className={
          "absolute right-0 z-50 min-w-44 rounded-lg border border-outline-variant bg-surface-container-lowest p-1 shadow-sm " +
          (opensUp ? "bottom-full" : "top-full")
        }
      >
        {reader && <a href="#/ho-so" className="block p-2 text-primary"
          onClick={e => e.currentTarget.closest("details")?.removeAttribute("open")}>Hồ sơ của tôi</a>}
        <button
          className="block w-full rounded px-3 py-2 text-left hover:bg-surface-container-low disabled:opacity-50"
          disabled={busy}
          onClick={refresh}
        >
          Làm mới dữ liệu
        </button>
        <button
          className="block w-full rounded px-3 py-2 text-left hover:bg-surface-container-low disabled:opacity-50"
          disabled={busy}
          onClick={logout}
        >
          Đăng xuất
        </button>
      </div>
    </details>
  );
}
function ReaderActions({account}: {account: AccountProps}) {
  return <div className="flex items-center gap-2">
    <a aria-label={"Thông báo, " + account.unread + " chưa đọc"} className="relative p-2 text-primary" href="#/thong-bao">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20a2 2 0 0 0 4 0" />
      </svg>
      {account.unread > 0 && <span className="absolute top-0 right-0 rounded-full px-1 text-xs bg-error text-white">{account.unread}</span>}
    </a>
    <a className="hidden lg:block text-primary text-sm" href="#/ho-so">Hồ sơ</a>
    <Account {...account} reader />
  </div>;
}

export function ReaderHeader({
  active,
  account,
}: {
  active: string;
  account: AccountProps;
}) {
  return (
    <>
      <header className="hidden md:block sticky top-0 z-30 w-full border-b border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface">
        <div className="flex justify-between items-center w-full max-w-7xl mx-auto px-8 h-16">
          <div className="flex items-center gap-5 lg:gap-10">
            <a
              className="font-title-lg text-title-lg font-semibold text-primary dark:text-inverse-primary tracking-tight"
              href="#/danh-muc"
            >
              Thư viện<span className="hidden lg:inline"> Thông minh</span>
            </a>
            <nav
              aria-label="Điều hướng chính"
              className="hidden md:flex items-center gap-3 lg:gap-6 whitespace-nowrap"
            >
              <a
                href="#/danh-muc"
                className={
                  "font-label-md text-label-md dark:border-inverse-primary pb-1 transition-colors duration-150" +
                  (active === "/danh-muc"
                    ? " text-primary font-semibold border-b-2 border-primary"
                    : " text-on-surface-variant")
                }
                aria-current={active === "/danh-muc" ? "page" : undefined}
              >
                Danh mục
              </a>
              <a href="#/goc-ban-doc" aria-current={active.startsWith("/goc-ban-doc") ? "page" : undefined}
                className="rounded-lg px-2 py-1 font-label-md text-label-md text-on-surface-variant hover:bg-surface-container-low aria-[current=page]:font-semibold aria-[current=page]:text-primary">
                Góc bạn đọc
              </a>
              <a
                href="#/dang-muon"
                className={
                  "font-label-md text-label-md dark:text-surface-variant hover:text-primary dark:hover:text-inverse-primary hover:bg-surface-container-low dark:hover:bg-surface-variant px-2 py-1 rounded-lg transition-colors duration-150" +
                  (active === "/dang-muon"
                    ? " text-primary font-semibold border-b-2 border-primary"
                    : " text-on-surface-variant")
                }
                aria-current={active === "/dang-muon" ? "page" : undefined}
              >
                <span className="hidden lg:inline">Sách đang mượn</span><span className="lg:hidden">Đang mượn</span>
              </a>
              <a
                href="#/lich-su"
                className={
                  "font-label-md text-label-md dark:text-surface-variant hover:text-primary dark:hover:text-inverse-primary hover:bg-surface-container-low dark:hover:bg-surface-variant px-2 py-1 rounded-lg transition-colors duration-150" +
                  (active === "/lich-su"
                    ? " text-primary font-semibold border-b-2 border-primary"
                    : " text-on-surface-variant")
                }
                aria-current={active === "/lich-su" ? "page" : undefined}
              >
                Lịch sử
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <ReaderActions account={account} />
          </div>
        </div>
      </header>
      <header className="md:hidden sticky top-0 z-40 flex justify-between items-center w-full px-4 h-14 bg-surface-container-lowest shadow-[0_1px_4px_rgba(26,28,27,0.04)]">
        <div className="flex items-center gap-3">
          <a
            aria-label="Danh mục"
            className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-surface-container-low transition-colors duration-150 active:scale-95"
            href="#/danh-muc"
          >
            <img
              alt="Ảnh đại diện độc giả"
              className="w-8 h-8 rounded-full object-cover border border-outline-variant"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCq_gm6VQGnMLLQj5YpykduGoJTPLHweAcpQEmzHo17G9WW6Cu4LTchQ6WpD4Ml14RjrcWU0c2boewtzds6SbnIKdXHYkWRjpOxz0O74o0nXCz9gQdrcmVwiuI10rELExmMZrZtSm-dxAyLgBrlSsfITeKg2ecPT6Z1jnu_3GlLftb8Lqv28INJfBxp9HLTq5p4CVrC8GCT25vJi-bJ4u_Ma3UtiGhcXuF5wBBSU2QX"
            />
          </a>
          <span className="hidden sm:inline font-title-md text-title-md font-bold tracking-tight text-primary">
            Thư viện Thông minh
          </span>
        </div>
        <ReaderActions account={account} />
      </header>
    </>
  );
}
export function ReaderBottom({ active }: { active: string }) {
  return (
    <nav
      aria-label="Điều hướng độc giả"
      className="md:hidden stitch-bottom-nav text-center fixed bottom-0 left-0 w-full z-40 grid grid-flow-col auto-cols-fr items-center px-2 py-2 bg-surface-container-lowest shadow-[0_-1px_4px_rgba(26,28,27,0.04)]"
    >
      <a
        className="flex flex-col items-center justify-center rounded-lg px-1 py-1.5 min-h-[44px] min-w-[44px] transition-colors duration-150 active:scale-95"
        href="#/danh-muc"
        aria-current={active === "/danh-muc" ? "page" : undefined}
      >
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[22px]"
        >
          menu_book
        </span>
        <span className="font-label-sm text-label-sm mt-0.5">Danh mục</span>
      </a>
      <a href="#/goc-ban-doc" aria-current={active.startsWith("/goc-ban-doc") ? "page" : undefined}
        className="flex min-h-11 flex-col items-center justify-center rounded-lg px-1 py-1.5">
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">forum</span>
        <span className="mt-0.5 text-label-sm font-label-sm max-[359px]:text-[11px]">Góc bạn đọc</span>
      </a>
      <a
        className="flex flex-col items-center justify-center hover:bg-surface-container-low hover:text-on-surface rounded-lg px-1 py-1.5 min-h-[44px] min-w-[44px] transition-colors duration-150 active:scale-95"
        href="#/dang-muon"
        aria-current={active === "/dang-muon" ? "page" : undefined}
      >
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[22px]"
        >
          auto_stories
        </span>
        <span className="font-label-sm text-label-sm mt-0.5">
          Đang mượn
        </span>
      </a>
      <a
        className="flex flex-col items-center justify-center hover:bg-surface-container-low hover:text-on-surface rounded-lg px-1 py-1.5 min-h-[44px] min-w-[44px] transition-colors duration-150 active:scale-95"
        href="#/lich-su"
        aria-current={active === "/lich-su" ? "page" : undefined}
      >
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[22px]"
        >
          history
        </span>
        <span className="font-label-sm text-label-sm mt-0.5">Lịch sử</span>
      </a>
    </nav>
  );
}
function QueueCount() {
  const [total,setTotal]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const refresh=()=>request<{total:number}>("/community/moderation/queue?size=1","GET",undefined,controller.signal)
      .then(data=>setTotal(data.total)).catch(()=>setTotal(0));
    void refresh();
    window.addEventListener("community-queue",refresh);
    const timer=window.setInterval(refresh,60000);
    return ()=>{controller.abort();window.clearInterval(timer);window.removeEventListener("community-queue",refresh);};
  },[]);
  return total>0 ? <span className="rounded-full bg-[#f9edcf] px-2 text-sm text-[#71430e]">{total}</span> : null;
}

export function StaffSidebar({
  path,
  account,
}: Pick<ShellProps, "path" | "account">) {
  return (
    <aside className="hidden md:flex flex-col justify-between w-56 h-screen py-6 px-4 shrink-0 sticky top-0 border-r border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface">
      <div>
        <div className="flex items-center gap-3 px-2 mb-8">
          <img
            alt="Ảnh đại diện thủ thư"
            className="w-10 h-10 rounded-full object-cover border border-outline-variant shrink-0"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCwwEqxO_LiIpRSS5RMOHST7LlubEFuydCAxA1ba2Yby8krP1TwsOz3P02intLQVLjco8niFRrbLttZOv5W4EJWkPxXqkviereAdCIps965z9I3wO1CFz2IpEMQOVxqTJvmd9oDdyazTQzpwrPiiE0_2pwevVvaaWSlTeruO09RxMOfZugh1DcMrf49kcT2erIDHjvloM9Aj0S4hRNDPWAyDQmYM6RtpLIAV-Uai_9Y"
          />
          <div className="min-w-0">
            <div className="font-title-md text-title-md font-semibold text-primary dark:text-inverse-primary truncate">
              Thủ thư
            </div>
            <div className="font-body-sm text-body-sm text-on-surface-variant truncate">
              {account.username}
            </div>
          </div>
        </div>
        <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
          <a
            className="flex items-center gap-3 rounded-lg py-2.5 pl-3 font-label-md text-label-md text-on-surface-variant hover:bg-surface-container-low aria-[current=page]:bg-secondary-container"
            href="#/thu-thu/tong-quan"
            aria-current={path === "/thu-thu/tong-quan" ? "page" : undefined}
          >
            <span
              className="material-symbols-outlined text-[20px]"
              aria-hidden="true"
            >
              dashboard
            </span>
            <span>Tổng quan</span>
          </a>
          <a
            href="#/thu-thu"
            className={
              "flex items-center gap-3 py-2.5 pl-3 hover:bg-surface-container-low dark:hover:bg-surface-variant hover:text-on-surface dark:hover:text-inverse-on-surface transition-colors duration-150 font-label-md text-label-md" +
              (path === "/thu-thu"
                ? " rounded-r-lg text-primary font-semibold border-l-2 border-primary"
                : " rounded-lg text-on-surface-variant")
            }
            aria-current={path === "/thu-thu" ? "page" : undefined}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[20px]"
            >
              swap_horiz
            </span>
            <span>Quầy mượn trả</span>
          </a>
          <a
            href="#/thu-thu/danh-muc"
            className={
              "flex items-center gap-3 py-2.5 pl-3 hover:bg-surface-container-low dark:hover:bg-surface-variant hover:text-on-surface dark:hover:text-inverse-on-surface transition-colors duration-150 font-label-md text-label-md" +
              (path === "/thu-thu/danh-muc"
                ? " rounded-r-lg text-primary font-semibold border-l-2 border-primary"
                : " rounded-lg text-on-surface-variant")
            }
            aria-current={path === "/thu-thu/danh-muc" ? "page" : undefined}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[20px]"
            >
              menu_book
            </span>
            <span>Danh mục</span>
          </a>
          <a
            href="#/thu-thu/doc-gia"
            className={
              "flex items-center gap-3 py-2.5 pl-3 hover:bg-surface-container-low dark:hover:bg-surface-variant hover:text-on-surface dark:hover:text-inverse-on-surface transition-colors duration-150 font-label-md text-label-md" +
              (path === "/thu-thu/doc-gia"
                ? " rounded-r-lg text-primary font-semibold border-l-2 border-primary"
                : " rounded-lg text-on-surface-variant")
            }
            aria-current={path === "/thu-thu/doc-gia" ? "page" : undefined}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[20px]"
            >
              group
            </span>
            <span>Độc giả</span>
          </a>
          <a
            href="#/thu-thu/luu-thong"
            className={
              "flex items-center gap-3 py-2.5 pl-3 hover:bg-surface-container-low dark:hover:bg-surface-variant hover:text-on-surface dark:hover:text-inverse-on-surface transition-colors duration-150 font-label-md text-label-md" +
              (path === "/thu-thu/luu-thong"
                ? " rounded-r-lg text-primary font-semibold border-l-2 border-primary"
                : " rounded-lg text-on-surface-variant")
            }
            aria-current={path === "/thu-thu/luu-thong" ? "page" : undefined}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[20px]"
            >
              analytics
            </span>
            <span>Theo dõi lưu thông</span>
          </a>
          {staffLinks.slice(-2).map(([href,label])=><a key={href} href={"#"+href}
            className="flex items-center gap-3 rounded-lg py-2.5 pl-3 text-label-md hover:bg-surface-container-low aria-[current=page]:bg-secondary-container"
            aria-current={path.startsWith(href)?"page":undefined}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{href.endsWith("kiem-duyet")?"fact_check":"forum"}</span>
            {label}{href.endsWith("kiem-duyet") && <QueueCount/>}
          </a>)}
        </nav>
      </div>
      <Account {...account} opensUp />
    </aside>
  );
}

const staffLinks = [
  ["/thu-thu/tong-quan", "Tổng quan"],
  ["/thu-thu", "Quầy mượn trả"],
  ["/thu-thu/danh-muc", "Danh mục"],
  ["/thu-thu/doc-gia", "Độc giả"],
  ["/thu-thu/luu-thong", "Theo dõi lưu thông"],
  ["/thu-thu/goc-ban-doc", "Góc bạn đọc"],
  ["/thu-thu/kiem-duyet", "Chờ duyệt"],
];

export function StaffShell({ path, account, children }: ShellProps) {
  return (
    <div className="min-h-screen bg-background font-body-md text-body-md text-on-background antialiased md:flex">
      <StaffSidebar path={path} account={account} />
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant bg-surface-container-lowest p-4 md:hidden">
        <span className="font-title-md text-title-md text-primary">
          Thủ thư
        </span>
        <Account {...account} />
        <nav
          aria-label="Điều hướng thủ thư"
          className="flex w-full items-center justify-between gap-1 text-center max-[359px]:gap-0"
        >
          {staffLinks.slice(0, 3).map(([href, label]) => (
            <a
              key={href}
              href={"#" + href}
              aria-current={path === href ? "page" : undefined}
              className="rounded-lg px-1 py-2 text-label-sm aria-[current=page]:bg-secondary-container"
            >
              {href === "/thu-thu" ? <><span className="max-[359px]:hidden">{label}</span><span className="hidden max-[359px]:inline">Quầy</span></> : label}
            </a>
          ))}
          <details className="relative">
            <summary className="cursor-pointer rounded-lg px-1 py-2 text-label-sm text-primary">
              {path === "/thu-thu/luu-thong" ? "Lưu thông" : path === "/thu-thu/doc-gia" ? "Độc giả" : "Thêm"}
            </summary>
            <div className="absolute right-0 z-50 w-52 rounded-xl border border-outline-variant bg-surface-container-lowest p-2 shadow-md">
              {staffLinks.slice(3).map(([href, label]) => <a key={href} href={"#" + href}
                className="block rounded-lg p-3 text-sm aria-[current=page]:bg-secondary-container"
                aria-current={path === href ? "page" : undefined}
                onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>{label}{href.endsWith("kiem-duyet") && <QueueCount/>}</a>)}
            </div>
          </details>
        </nav>
      </header>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function ReaderShell({ path, account, children }: ShellProps) {
  const detail = path.startsWith("/sach/");
  const active = detail ? "/danh-muc" : path;
  return (
    <div className="min-h-screen bg-background font-body-md text-body-md text-on-background antialiased">
      {detail ? (
        <div className="hidden md:block">
          <ReaderHeader active={active} account={account} />
        </div>
      ) : (
        <ReaderHeader active={active} account={account} />
      )}
      {children}
      {!detail && <ReaderBottom active={active} />}
    </div>
  );
}
