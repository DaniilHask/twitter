import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";

type Status = "loading" | "success" | "error";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("Please check the confirmation link....");

  useEffect(() => {
    const token = searchParams.get("token")?.trim();

    if (!token) {
      setStatus("error");
      setMessage("The confirmation token is missing from the link.");
      return;
    }

    let cancelled = false;

    api
      .post("/auth/verify-email", { token })
      .then((res) => {
        if (cancelled) return;
        setStatus("success");
        setMessage(
          res.data?.message || "The email has been successfully verified.",
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus("error");
        setMessage(
          err?.response?.data?.message ||
            "The confirmation link is invalid or has expired.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-950 text-neutral-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-6 text-center space-y-4">
        {status === "loading" && (
          <>
            <h1 className="text-xl font-semibold">Email Verification</h1>
            <p className="text-sm text-neutral-400">{message}</p>
          </>
        )}

        {status === "success" && (
          <>
            <h1 className="text-xl font-semibold text-emerald-400">
              Email Verified
            </h1>
            <p className="text-sm text-neutral-300">{message}</p>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                to="/"
                className="rounded-full bg-sky-500 px-5 py-2 text-sm font-medium text-white hover:bg-sky-600 transition"
              >
                Go to Feed
              </Link>
              <Link
                to="/login"
                className="rounded-full border border-neutral-700 px-5 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-800 transition"
              >
                Log in
              </Link>
            </div>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="text-xl font-semibold text-rose-400">
              Verification Error
            </h1>
            <p className="text-sm text-neutral-300">{message}</p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-block rounded-full bg-neutral-800 px-5 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-700 transition"
              >
                Return to Login
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}