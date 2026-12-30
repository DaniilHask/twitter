import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MailCheck,
  ShieldAlert,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth, type User } from "../context/useAuth";

type Status = "loading" | "success" | "error";

interface VerifyResponse {
  verified?: boolean;
  token?: string;
  user?: Partial<User> &
    Pick<User, "id" | "email" | "username" | "displayName">;
  message?: string;
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    const response = (err as { response?: { data?: { message?: unknown } } })
      .response;
    if (typeof response?.data?.message === "string") {
      return response.data.message;
    }
  }
  return fallback;
}

const verificationRequests = new Map<string, Promise<VerifyResponse>>();

function verifyTokenOnce(token: string): Promise<VerifyResponse> {
  const existing = verificationRequests.get(token);
  if (existing) return existing;

  const request = api
    .post<VerifyResponse>("/auth/verify-email", { token })
    .then((res) => res.data);

  verificationRequests.set(token, request);
  return request;
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const token = searchParams.get("token")?.trim() || "";

  const [status, setStatus] = useState<Status>(() =>
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState(() =>
    token
      ? "Please wait while we check the confirmation link..."
      : "The confirmation token is missing from the link.",
  );

  useEffect(() => {
    if (!token) {
      return;
    }

    let mounted = true;

    verifyTokenOnce(token)
      .then((data) => {
        if (!mounted) return;
        if (data?.token && data?.user) {
          const normalizedUser = {
            ...data.user,
            emailVerified: Boolean(data.user.emailVerified),
          } as User;
          login(data.token, normalizedUser);
        }
        setStatus("success");
        setMessage(
          data?.message || "The email has been successfully verified.",
        );
      })
      .catch((err: unknown) => {
        verificationRequests.delete(token);
        if (!mounted) return;
        setStatus("error");
        setMessage(
          getApiErrorMessage(
            err,
            "The confirmation link is invalid or has expired.",
          ),
        );
      });

    return () => {
      mounted = false;
    };
  }, [token, login]);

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
              Account Verification
            </div>
          </div>
        </div>

        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-500/12 border border-teal-400/25 text-teal-300 text-xs font-medium mb-2.5">
            <MailCheck size={13} />
            <span>Email Confirmation</span>
          </div>
        </div>

        {status === "loading" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Loader2
                size={22}
                className="text-teal-400 animate-spin shrink-0"
              />
              <h1 className="text-xl font-bold tracking-tight text-white">
                Verifying Email
              </h1>
            </div>
            <div className="p-3.5 rounded-xl bg-[#081419]/90 border border-slate-800/80 text-sm text-slate-400">
              {message}
            </div>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Email Verified
            </h1>
            <div className="p-3.5 rounded-xl bg-teal-950/50 border border-teal-400/35 text-teal-200 text-sm flex items-start gap-2.5">
              <CheckCircle2
                size={18}
                className="text-teal-300 shrink-0 mt-0.5"
              />
              <span>{message}</span>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/"
                className="flex-1 text-center py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 font-bold text-sm text-slate-950 shadow-[0_8px_24px_-8px_rgba(20,184,166,0.65)] transition-all duration-200"
              >
                Go to Feed
              </Link>
              <Link
                to="/login"
                className="flex-1 text-center py-3 rounded-xl bg-[#081419]/90 border border-slate-800/90 hover:border-teal-500/40 font-semibold text-sm text-slate-200 hover:text-teal-200 transition-colors"
              >
                Log in
              </Link>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Verification Error
            </h1>
            <div className="p-3.5 rounded-xl bg-rose-950/45 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-2.5">
              <ShieldAlert
                size={18}
                className="text-rose-400 shrink-0 mt-0.5"
              />
              <span>{message}</span>
            </div>
            <div className="pt-2">
              <Link
                to="/login"
                className="w-full inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-[#081419]/90 border border-slate-800/90 hover:border-teal-500/40 text-sm font-semibold text-slate-200 hover:text-teal-200 transition-colors"
              >
                <ArrowLeft size={15} />
                <span>Return to Login</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
