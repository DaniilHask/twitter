import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, X } from "lucide-react";

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  variant?: "danger" | "primary";
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export function ConfirmModal({
  isOpen,
  title = "Delete post?",
  message = "This action cannot be undone. The post and its data will be permanently removed.",
  confirmLabel = "Delete",
  loadingLabel,
  cancelLabel = "Cancel",
  loading = false,
  variant = "danger",
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [isOpen, loading, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const isDanger = variant === "danger";

  return createPortal(
    <div
      className="kova-modal-backdrop fixed inset-0 z-[100] flex min-h-dvh w-screen items-center justify-center overflow-hidden bg-[#020608]/80 p-4 backdrop-blur-md"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl ${
          isDanger ? "bg-rose-500/15" : "bg-teal-500/15"
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/3 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl"
      />

      <style>{`
        @keyframes kovaBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes kovaDialogIn {
          from { opacity: 0; transform: translateY(8px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .kova-modal-backdrop {
          animation: kovaBackdropIn 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .kova-modal-dialog {
          animation: kovaDialogIn 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .kova-modal-backdrop, .kova-modal-dialog {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
        }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        className="kova-modal-dialog relative z-10 w-full max-w-sm rounded-2xl border border-teal-900/50 bg-gradient-to-b from-[#07151b] to-[#050f13] p-6 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={loading}
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800/60 transition cursor-pointer disabled:opacity-40"
        >
          <X size={18} />
        </button>

        <div className="flex items-start gap-3.5">
          <div
            className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center border ${
              isDanger
                ? "bg-rose-950/50 border-rose-500/30 text-rose-400"
                : "bg-teal-950/50 border-teal-400/30 text-teal-300"
            }`}
          >
            <AlertTriangle size={20} />
          </div>
          <div className="min-w-0 pr-5">
            <h3 className="text-lg font-bold text-white leading-tight">
              {title}
            </h3>
            <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#081419] border border-slate-800 hover:border-teal-500/35 text-sm font-semibold text-slate-200 transition cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition cursor-pointer disabled:opacity-50 ${
              isDanger
                ? "bg-rose-600 hover:bg-rose-500 text-white shadow-[0_8px_20px_-8px_rgba(225,29,72,0.65)]"
                : "bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950"
            }`}
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            <span>
              {loading ? (loadingLabel ?? "Deleting...") : confirmLabel}
            </span>{" "}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
