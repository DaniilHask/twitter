import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [loginValue, setLoginValue] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    try {
      if (mode === "login") {
        const { data } = await api.post("/auth/login", {
          login: loginValue,
          password,
          rememberMe,
        });
        login(data.token, data.user);
        navigate("/");
      } else if (mode === "register") {
        const { data } = await api.post("/auth/register", {
          email,
          username,
          displayName,
          password,
        });
        login(data.token, data.user);
        setInfo(
          data.message ||
            "Registration successful! We've sent you an email confirmation (in dev mode, the link is also displayed in the server console).",
        );
      } else {
        const { data } = await api.post("/auth/forgot-password", { email });
        setInfo(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "An error occurred");
    }
  };

  const switchMode = (nextMode: "login" | "register" | "forgot") => {
    setMode(nextMode);
    setError("");
    setInfo("");
  };

  const fieldClass =
    "kova-field w-full px-3.5 py-2.5 rounded-lg bg-[#071317] border border-[#16323a] text-slate-100 text-sm placeholder:text-slate-500 focus:border-teal-400 focus:bg-[#09181d] outline-none transition-colors duration-200";

  return (
    <div className="h-screen h-[100dvh] w-full min-h-0 min-w-0 grid lg:grid-cols-12 overflow-hidden bg-[#040b0e] text-slate-100">
      <style>{`
        @keyframes kovaFadeUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes kovaAmbientFade {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        .kova-enter {
          opacity: 0;
          animation: kovaFadeUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .kova-ambient {
          opacity: 0;
          animation: kovaAmbientFade 1s ease-out forwards;
        }
        /* Keep the authentication layout inside the viewport on every screen. */
        .kova-main-content {
          width: 100%;
          min-width: 0;
          max-height: 100%;
        }
        @media (max-height: 760px) {
          .kova-main-content { gap: 0.875rem; }
          .kova-main { padding-top: 0.75rem; padding-bottom: 0.75rem; }
          .kova-field { padding-top: 0.5rem; padding-bottom: 0.5rem; }
        }
        @media (max-height: 640px) {
          .kova-main-content { gap: 0.625rem; }
          .kova-main { padding: 0.5rem 1rem; }
          .kova-main-content h1 { font-size: 1.35rem; line-height: 1.6rem; }
          .kova-main-content .kova-subtitle { margin-top: 0.25rem; }
          .kova-field { padding-top: 0.375rem; padding-bottom: 0.375rem; }
        }
        @media (prefers-reduced-motion: reduce) {
          .kova-enter,
          .kova-ambient {
            opacity: 1 !important;
            transform: none !important;
            animation: none !important;
          }
        }
      `}</style>

      <aside className="relative hidden min-h-0 min-w-0 lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 border-r border-teal-900/40 bg-gradient-to-br from-[#06181e] via-[#041014] to-[#071f26] overflow-hidden">
        <div
          aria-hidden="true"
          className="kova-ambient pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(45, 212, 191, 0.25) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div
          aria-hidden="true"
          style={{ animationDelay: "120ms" }}
          className="kova-ambient pointer-events-none absolute -top-24 right-10 h-80 w-80 rounded-full bg-teal-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          style={{ animationDelay: "220ms" }}
          className="kova-ambient pointer-events-none absolute bottom-10 -left-16 h-96 w-96 rounded-full bg-cyan-600/10 blur-3xl"
        />

        <div
          style={{ animationDelay: "60ms" }}
          className="kova-enter relative flex items-center gap-3"
        >
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-teal-400/15 to-cyan-500/10 border border-teal-400/30 flex items-center justify-center overflow-hidden shadow-[0_0_24px_-6px_rgba(45,212,191,0.35)]">
            <img
              src="/icon.png"
              alt="KoVa logo"
              className="h-8 w-8 object-contain"
            />
          </div>
          <div>
            <div className="font-bold tracking-wide text-slate-100">KoVa</div>
            <div className="text-[11px] uppercase tracking-widest text-teal-400/80">
              Social Network
            </div>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="relative max-w-lg space-y-6">
            <div
              style={{ animationDelay: "140ms" }}
              className="kova-enter inline-block px-3 py-1 rounded-md bg-teal-500/10 border border-teal-500/25 text-teal-300 text-xs font-medium tracking-wide"
            >
              Real-time communication &amp; communities
            </div>
            <h2
              style={{ animationDelay: "210ms" }}
              className="kova-enter text-4xl xl:text-5xl font-bold tracking-tight leading-[1.15] text-white"
            >
              Share. Discuss.{" "}
              <span className="text-teal-400">Create. Together.</span>
            </h2>
            <p
              style={{ animationDelay: "280ms" }}
              className="kova-enter text-slate-400 text-base leading-relaxed"
            >
              A space for meaningful discussions, instant idea exchange, and
              professional communities without unnecessary visual noise.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div
                style={{ animationDelay: "340ms" }}
                className="kova-enter p-3.5 rounded-xl bg-[#07161b]/80 border border-teal-500/15 hover:border-teal-400/30 transition-colors duration-200"
              >
                <div className="text-teal-300 font-semibold text-sm">
                  Live Feed
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Current publications and trends
                </div>
              </div>
              <div
                style={{ animationDelay: "400ms" }}
                className="kova-enter p-3.5 rounded-xl bg-[#07161b]/80 border border-teal-500/15 hover:border-teal-400/30 transition-colors duration-200"
              >
                <div className="text-teal-300 font-semibold text-sm">
                  Direct
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Private chats and notifications
                </div>
              </div>
              <div
                style={{ animationDelay: "460ms" }}
                className="kova-enter p-3.5 rounded-xl bg-[#07161b]/80 border border-teal-500/15 hover:border-teal-400/30 transition-colors duration-200"
              >
                <div className="text-teal-300 font-semibold text-sm">
                  Security
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  OAuth and account protection
                </div>
              </div>
            </div>
          </div>
        </div>
        <div
          style={{ animationDelay: "500ms" }}
          className="kova-enter relative flex items-center justify-between text-xs text-slate-500 border-t border-teal-900/30 pt-5"
        >
          <span>𝕏 Clone • KoVa Edition</span>
          <span>Calm &amp; Focused Interface</span>
        </div>
      </aside>

      <main className="kova-main lg:col-span-6 xl:col-span-5 flex min-h-0 min-w-0 items-start justify-center overflow-hidden px-6 py-6 sm:px-10 sm:py-10 bg-[#050d10]">
        <div className="kova-main-content flex h-full max-w-md flex-col justify-start gap-6">
          <div style={{ animationDelay: "100ms" }} className="kova-enter">
            <div className="lg:hidden inline-flex items-center gap-2.5 text-teal-300 font-bold text-sm mb-3">
              <img
                src="/icon.png"
                alt="KoVa logo"
                className="h-6 w-6 rounded-md object-contain"
              />
              <span>KoVa</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-center">
              {mode === "login" && "Welcome back"}
              {mode === "register" && "Create your account"}
              {mode === "forgot" && "Reset password"}
            </h1>
            <p className="kova-subtitle text-slate-400 text-sm mt-1.5 text-center">
              {mode === "login" && "Enter your credentials to access your feed"}
              {mode === "register" &&
                "Fill in the details below to get started"}
              {mode === "forgot" &&
                "We will send a recovery link to your email"}
            </p>
          </div>

          <div className="h-10 shrink-0">
            {mode !== "forgot" ? (
              <div
                style={{ animationDelay: "180ms" }}
                className="kova-enter flex h-10 border-b border-[#142c33] text-sm font-medium"
              >
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`pb-3 pr-6 border-b-2 transition-colors duration-200 ${
                    mode === "login"
                      ? "border-teal-400 text-teal-300"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className={`pb-3 px-6 border-b-2 transition-colors duration-200 ${
                    mode === "register"
                      ? "border-teal-400 text-teal-300"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Create Account
                </button>
              </div>
            ) : (
              <div aria-hidden="true" className="h-10" />
            )}
          </div>

          <div className="flex shrink-0 items-start" aria-live="polite">
            {error ? (
              <div className="w-full rounded-lg border-l-4 border-rose-500 bg-rose-950/40 p-3.5 text-sm text-rose-200">
                {error}
              </div>
            ) : info ? (
              <div className="w-full space-y-2 rounded-lg border-l-4 border-teal-400 bg-teal-950/50 p-3.5 text-sm text-teal-100">
                <div>{info}</div>
                {mode === "register" && (
                  <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="inline-block text-xs font-semibold text-teal-300 underline underline-offset-4 transition-colors hover:text-white"
                  >
                    Go to feed →
                  </button>
                )}
              </div>
            ) : null}
          </div>

          <form
            onSubmit={handleSubmit}
            style={{ animationDelay: "250ms" }}
            className="kova-enter kova-form space-y-4 max-[760px]:space-y-3 max-[640px]:space-y-2"
          >
            {mode === "login" && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Email or username
                  </label>
                  <input
                    type="text"
                    maxLength={254}
                    placeholder="name@example.com"
                    value={loginValue}
                    onChange={(e) => setLoginValue(e.target.value)}
                    className={fieldClass}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs text-teal-400 hover:text-teal-300 hover:underline transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    maxLength={128}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={fieldClass}
                    required
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-teal-400"
                  />
                  Keep me signed in
                </label>
              </>
            )}

            {mode === "register" && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Email
                  </label>
                  <input
                    type="email"
                    maxLength={254}
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={fieldClass}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                      Username
                    </label>
                    <input
                      type="text"
                      maxLength={20}
                      placeholder="alex_dev"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className={fieldClass}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                      Display name
                    </label>
                    <input
                      type="text"
                      maxLength={50}
                      placeholder="Alex"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className={fieldClass}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    maxLength={128}
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={fieldClass}
                    required
                  />
                </div>
              </>
            )}

            {mode === "forgot" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Account email
                </label>
                <input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={fieldClass}
                  required
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 active:scale-[0.99] font-semibold text-sm text-slate-950 transition-all duration-150 cursor-pointer"
            >
              {mode === "login"
                ? "Log in"
                : mode === "register"
                  ? "Register"
                  : "Send Link"}
            </button>
          </form>

          {mode !== "forgot" && (
            <div
              style={{ animationDelay: "330ms" }}
              className="kova-enter space-y-4"
            >
              <div className="relative flex items-center justify-center text-xs text-slate-500">
                <span className="w-full border-t border-[#142c33]" />
                <span className="bg-[#050d10] px-3 uppercase tracking-wider text-[11px]">
                  or
                </span>
                <span className="w-full border-t border-[#142c33]" />
              </div>

              <a
                href={`${import.meta.env.VITE_API_URL || "http://localhost:3000"}/api/auth/google`}
                className="flex items-center justify-center gap-2.5 w-full py-2.5 rounded-lg bg-[#08151a] border border-[#18363f] hover:border-teal-500/40 hover:bg-[#0b1d24] text-sm font-medium text-slate-200 transition-colors duration-200"
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-teal-500/20 text-[11px] font-bold text-teal-300">
                  G
                </span>
                <span>Continue with Google</span>
              </a>
            </div>
          )}

          <div
            style={{ animationDelay: "400ms" }}
            className="kova-enter pt-2 text-center text-xs text-slate-400"
          >
            {mode === "login" ? (
              <>
                New to KoVa?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="text-teal-400 hover:text-teal-300 font-medium hover:underline transition-colors"
                >
                  Create an account
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-teal-400 hover:text-teal-300 font-medium hover:underline transition-colors"
              >
                ← Back to sign in
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
