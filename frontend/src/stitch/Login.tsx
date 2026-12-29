import { useState, type FormEvent } from "react";
import { message } from "../api";

// Markup from Stitch ng_nh_p/code.html.
export function Login({
  login,
  initialError,
}: {
  login: (username: string, password: string) => Promise<void>;
  initialError: string;
}) {
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setLoading(true);
    try {
      await login(
        String(form.get("cardId")).trim().toUpperCase(),
        String(form.get("password")),
      );
    } catch (failure) {
      setError(message(failure));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-background text-on-background font-body-md text-body-md antialiased min-h-screen flex flex-col justify-between selection:bg-primary-fixed selection:text-on-primary-fixed">
      <main className="flex-1 flex flex-col items-center justify-center px-margin py-space-xl">
        <div className="w-full max-w-[420px] flex flex-col items-center">
          <div className="flex flex-col items-center text-center mb-space-xl">
            <div className="w-12 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant flex items-center justify-center mb-space-md">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-primary text-[24px]"
                data-icon="local_library"
              >
                local_library
              </span>
            </div>
            <h1 className="font-title-lg text-title-lg text-primary tracking-tight">
              Thư viện Thông minh
            </h1>
            <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
              Không gian tra cứu &amp; quản lý lưu thông tài liệu
            </p>
          </div>
          <section className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl p-8">
            <div className="mb-6">
              <h2 className="font-headline-sm text-headline-sm text-on-surface">
                Đăng nhập hệ thống
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                Nhập thông tin thẻ thư viện hoặc tài khoản nội bộ để tiếp tục.
              </p>
            </div>
            <form className="space-y-5" id="loginForm" onSubmit={submit}>
              <div>
                <label
                  className="block font-label-md text-label-md text-on-surface mb-1.5"
                  htmlFor="cardId"
                >
                  Mã thẻ hoặc định danh đăng nhập
                </label>
                <div className="relative">
                  <input
                    autoComplete="username"
                    className="w-full h-10 px-3.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-mono-md text-mono-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors duration-150"
                    id="cardId"
                    name="cardId"
                    placeholder="DG-2026-0842"
                    required
                    type="text"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    className="block font-label-md text-label-md text-on-surface"
                    htmlFor="password"
                  >
                    Mật khẩu
                  </label>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Liên hệ thủ thư để đặt lại mật khẩu
                  </span>
                </div>
                <div className="relative">
                  <input
                    autoComplete="current-password"
                    className="w-full h-10 pl-3.5 pr-10 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors duration-150"
                    id="password"
                    name="password"
                    placeholder="••••••••"
                    required
                    type={visible ? "text" : "password"}
                  />
                  <button
                    aria-label="Hiện hoặc ẩn mật khẩu"
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-on-surface-variant hover:text-on-surface focus:outline-none transition-colors duration-150"
                    id="togglePassword"
                    type="button"
                    onClick={() => setVisible(!visible)}
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[20px]"
                      id="toggleIcon"
                    >
                      {visible ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>
              {error && (
                <p
                  className="rounded-lg bg-error-container px-3.5 py-2.5 text-on-error-container"
                  role="alert"
                >
                  {error}
                </p>
              )}
              <button
                className="w-full h-10 bg-primary-container hover:bg-primary text-on-primary font-label-md text-label-md rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-primary-container focus:ring-offset-2 focus:ring-offset-surface-container-lowest"
                type="submit"
                disabled={loading}
              >
                <span>{loading ? "Đang đăng nhập…" : "Đăng nhập"}</span>
              </button>
            </form>
          </section>
          <div className="mt-5 flex items-start gap-2.5 px-2 max-w-[380px]">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-on-surface-variant text-[18px] shrink-0 mt-0.5"
              data-icon="info"
            >
              info
            </span>
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              Hệ thống sẽ tự động điều hướng đến không gian làm việc phù hợp
              theo vai trò
              <span className="text-on-surface font-medium">Độc giả</span>
              hoặc
              <span className="text-on-surface font-medium">Thủ thư</span>
              sau khi xác thực.
            </p>
          </div>
        </div>
      </main>
      <footer className="py-5 px-margin text-center">
        <p className="font-label-sm text-label-sm text-outline">
          <a className="hover:underline" href="#/he-thong">
            Trạng thái hệ thống
          </a>
        </p>
      </footer>
    </div>
  );
}
