import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { api } from "../api/client";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token")?.trim() || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => navigate("/login"), 1500);
    return () => clearTimeout(timer);
  }, [success, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!token) {
      setError("Password reset token is missing from the link.");
      return;
    }

    if (newPassword.length < 6) {
      setError("The password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/auth/reset-password", {
        token,
        newPassword,
      });
      setSuccess(
        data?.message || "The password has been successfully updated.",
      );
    } catch (err: unknown) {
      const apiMessage =
        typeof err === "object" && err !== null
          ? (err as { response?: { data?: { message?: unknown } } }).response
              ?.data?.message
          : undefined;
      setError(
        typeof apiMessage === "string"
          ? apiMessage
          : "The reset link is invalid or has expired.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 bg-[#040b0e] text-slate-100 selection:bg-teal-500/30 selection:text-teal-100 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 h-96 w-96 rounded-full bg-teal-500/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-1/4 h-[26rem] w-[26rem] rounded-full bg-cyan-600/8 blur-3xl"
      />

      <div className="relative w-full max-w-md min-w-0 rounded-2xl border border-teal-900/35 bg-[#050f13]/90 backdrop-blur-xl p-7 sm:p-8 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 shrink-0 rounded-xl bg-gradient-to-br from-teal-400/15 to-cyan-500/10 border border-teal-400/30 flex items-center justify-center overflow-hidden shadow-[0_0_20px_-6px_rgba(45,212,191,0.35)]">
            <img
              src="/icon.png"
              alt="KoVa logo"
              className="h-7 w-7 object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-lg font-bold tracking-wide text-slate-100 leading-none">
              KoVa
            </div>
            <div className="text-[10px] uppercase tracking-widest text-teal-400/80 mt-1">
              Account Security
            </div>
          </div>
        </div>

        <div className="mb-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-500/12 border border-teal-400/25 text-teal-300 text-xs font-medium mb-2.5">
            <KeyRound size={13} />
            <span>Password Recovery</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Set a new password
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Choose a strong password to regain access to your account.
          </p>
        </div>

        {!token && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-950/45 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-2.5">
            <ShieldAlert size={18} className="text-rose-400 shrink-0 mt-0.5" />
            <span>
              The password reset token is not found in the link. Please request
              a new reset.
            </span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-950/45 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-2.5">
            <ShieldAlert size={18} className="text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3.5 rounded-xl bg-teal-950/50 border border-teal-400/35 text-teal-200 text-sm space-y-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                size={18}
                className="text-teal-300 shrink-0 mt-0.5"
              />
              <span>{success}</span>
            </div>
            <Link
              to="/login"
              className="inline-block text-xs font-semibold text-teal-300 hover:text-teal-100 underline pl-7"
            >
              Go to Login
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Lock
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="password"
              maxLength={128}
              placeholder="New password (minimum 6 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-w-0 pl-10 pr-4 py-3 rounded-xl bg-[#081419]/90 border border-slate-800/90 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400/70 outline-none transition-colors"
              required
            />
          </div>

          <div className="relative">
            <Lock
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="password"
              maxLength={128}
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-w-0 pl-10 pr-4 py-3 rounded-xl bg-[#081419]/90 border border-slate-800/90 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400/70 outline-none transition-colors"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading || !token || Boolean(success)}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 disabled:opacity-45 disabled:pointer-events-none font-bold text-sm text-slate-950 shadow-[0_8px_24px_-8px_rgba(20,184,166,0.65)] transition-all duration-200 cursor-pointer"
          >
            {loading ? "Saving..." : "Update Password"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-teal-900/30 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-teal-300 transition-colors"
          >
            <ArrowLeft size={15} />
            <span>Return to login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
