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

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-8">
        <h1 className="text-3xl font-black text-sky-500 mb-2">𝕏 Clone</h1>
        <p className="text-zinc-400 mb-6">
          {mode === "login" && "Log in to your account"}
          {mode === "register" && "Create a new account"}
          {mode === "forgot" && "Password recovery"}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/60 border border-red-800 text-red-300 text-sm">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-sm space-y-2">
            <div>{info}</div>
            {mode === "register" && (
              <button
                type="button"
                onClick={() => navigate("/")}
                className="text-xs font-semibold underline text-emerald-200 hover:text-white"
              >
                Перейти в ленту →
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "login" && (
            <>
              <input
                type="text"
                placeholder="Email or username"
                value={loginValue}
                onChange={(e) => setLoginValue(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
                required
              />
              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-sky-500"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="text-sky-500 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            </>
          )}

          {mode === "register" && (
            <>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
                required
              />
              <input
                type="text"
                placeholder="Username (latin, e.g., alex_dev)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
                required
              />
              <input
                type="text"
                placeholder="Display name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
                required
              />
              <input
                type="password"
                placeholder="Password (minimum 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
                required
              />
            </>
          )}

          {mode === "forgot" && (
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
              required
            />
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-full bg-sky-500 hover:bg-sky-600 font-bold text-white transition"
          >
            {mode === "login"
              ? "Log in"
              : mode === "register"
                ? "Register"
                : "Send Link"}
          </button>
        </form>
        <a
          href={`${import.meta.env.VITE_API_URL || "http://localhost:3000"}/api/auth/google`}
          className="mt-3 block w-full py-3 rounded-full border border-zinc-700 hover:bg-zinc-900 text-center font-bold text-sm transition"
        >
          Sign in with Google
        </a>
        <div className="mt-6 text-center text-sm text-zinc-400">
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                onClick={() => setMode("register")}
                className="text-sky-500 hover:underline"
              >
                Register
              </button>
            </>
          ) : (
            <button
              onClick={() => setMode("login")}
              className="text-sky-500 hover:underline"
            >
              Return to login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}