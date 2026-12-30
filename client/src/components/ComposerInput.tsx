import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ImagePlus, Loader2, Smile } from "lucide-react";
import { api } from "../api/client";

interface MentionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
}

const EMOJI_LIST = [
  "😀",
  "😂",
  "🥹",
  "😍",
  "😎",
  "🤔",
  "🔥",
  "❤️",
  "👍",
  "👏",
  "🙌",
  "🎉",
  "✨",
  "🚀",
  "💯",
  "👀",
  "😢",
  "😡",
  "🤯",
  "🥳",
  "🤝",
  "💡",
  "⚡",
  "🌟",
];

interface ComposerInputProps {
  value: string;
  onChange: (value: string) => void;
  imageUrl?: string;
  onImageUrlChange?: (url: string) => void;
  onSubmit: (e: FormEvent) => void | Promise<void>;
  placeholder?: string;
  submitLabel?: string;
  submittingLabel?: string;
  submitting?: boolean;
  maxLength?: number;
  rows?: number;
  error?: string;
  onError?: (message: string) => void;
  allowImage?: boolean;
  allowHashtagButton?: boolean;
  headerSlot?: ReactNode;
  className?: string;
  textareaClassName?: string;
}

export function ComposerInput({
  value,
  onChange,
  imageUrl = "",
  onImageUrlChange,
  onSubmit,
  placeholder = "What's new? Use @username or #hashtag...",
  submitLabel = "Publish",
  submittingLabel = "Publishing...",
  submitting = false,
  maxLength = 280,
  rows = 3,
  error = "",
  onError,
  allowImage = true,
  headerSlot,
  className = "",
  textareaClassName = "",
}: ComposerInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number>(-1);
  const [mentionUsers, setMentionUsers] = useState<MentionUser[]>([]);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);

  useEffect(() => {
    if (mentionQuery === null) return;

    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(
          `/users/search?q=${encodeURIComponent(mentionQuery)}`,
        );
        if (ignore) return;
        const list = Array.isArray(res.data)
          ? res.data
          : (res.data?.items ?? []);
        setMentionUsers(list.slice(0, 6));
        setSelectedMentionIndex(0);
      } catch {
        try {
          const fallback = await api.get(
            `/users?search=${encodeURIComponent(mentionQuery)}`,
          );
          if (ignore) return;
          const list = Array.isArray(fallback.data)
            ? fallback.data
            : (fallback.data?.items ?? []);
          setMentionUsers(list.slice(0, 6));
          setSelectedMentionIndex(0);
        } catch {
          if (!ignore) setMentionUsers([]);
        }
      }
    }, 150);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [mentionQuery]);

  const insertAtCursor = (snippet: string, triggerMention = false) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      const next = (value + snippet).slice(0, maxLength);
      onChange(next);
      return;
    }

    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    const nextValue = (
      value.slice(0, start) +
      snippet +
      value.slice(end)
    ).slice(0, maxLength);
    onChange(nextValue);

    const nextPos = Math.min(start + snippet.length, maxLength);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextPos, nextPos);
      if (triggerMention) {
        setMentionQuery("");
        setMentionStartIndex(nextPos - 1);
      }
    });
  };

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = e.target.value;
    const cursorPos = e.target.selectionStart ?? nextValue.length;
    onChange(nextValue);

    const textBeforeCursor = nextValue.slice(0, cursorPos);
    const match = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);

    if (match) {
      setMentionQuery(match[1]);
      setMentionStartIndex(textBeforeCursor.lastIndexOf("@"));
    } else {
      setMentionQuery(null);
      setMentionStartIndex(-1);
    }
  };

  const selectMention = (username: string) => {
    const textarea = textareaRef.current;
    const cursorPos = textarea?.selectionStart ?? value.length;

    if (mentionStartIndex >= 0) {
      const before = value.slice(0, mentionStartIndex);
      const after = value.slice(cursorPos);
      const inserted = `@${username} `;
      const nextValue = (before + inserted + after).slice(0, maxLength);
      onChange(nextValue);

      requestAnimationFrame(() => {
        if (textarea) {
          textarea.focus();
          const nextPos = Math.min(before.length + inserted.length, maxLength);
          textarea.setSelectionRange(nextPos, nextPos);
        }
      });
    }

    setMentionQuery(null);
    setMentionStartIndex(-1);
    setMentionUsers([]);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery !== null && mentionUsers.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedMentionIndex((prev) => (prev + 1) % mentionUsers.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedMentionIndex(
          (prev) => (prev - 1 + mentionUsers.length) % mentionUsers.length,
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        selectMention(mentionUsers[selectedMentionIndex].username);
        return;
      }
      if (e.key === "Escape") {
        setMentionQuery(null);
        return;
      }
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onImageUrlChange) return;

    onError?.("");
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const { data } = await api.post("/upload", formData);
      onImageUrlChange(data.url);
    } catch (err: unknown) {
      const message =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response
          ?.data?.message === "string"
          ? (err as { response: { data: { message: string } } }).response.data
              .message
          : "Failed to upload image";
      onError?.(message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    setShowEmojiPicker(false);
    setMentionQuery(null);
    await onSubmit(e);
  };

  const isOverLimit = value.length > maxLength;
  const canSubmit =
    !submitting &&
    !uploadingImage &&
    !isOverLimit &&
    (Boolean(value.trim()) || Boolean(allowImage && imageUrl));

  return (
    <form
      onSubmit={handleFormSubmit}
      className={`relative min-w-0 ${className}`}
    >
      {headerSlot}

      <textarea
        ref={textareaRef}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={handleTextChange}
        onKeyDown={handleKeyDown}
        className={`w-full min-w-0 bg-transparent resize-none outline-none text-lg placeholder-slate-500 text-slate-100 ${textareaClassName}`}
      />

      {mentionQuery !== null && mentionUsers.length > 0 && (
        <div className="mb-3 rounded-xl border border-teal-500/30 bg-[#07151a] shadow-xl overflow-hidden">
          {mentionUsers.map((u, idx) => (
            <button
              key={u.id}
              type="button"
              onClick={() => selectMention(u.username)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition cursor-pointer ${
                idx === selectedMentionIndex
                  ? "bg-teal-500/20 text-white"
                  : "hover:bg-[#0b1f26] text-slate-200"
              }`}
            >
              <img
                src={
                  u.avatarUrl ||
                  `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(u.username)}`
                }
                alt={u.username}
                className="w-8 h-8 rounded-full object-cover border border-teal-500/20 bg-[#08171c] shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">
                  {u.displayName}
                </div>
                <div className="text-xs text-teal-300/80 truncate">
                  @{u.username}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {allowImage && imageUrl && (
        <div className="relative mb-3">
          <img
            src={imageUrl}
            alt="Preview"
            className="max-h-60 rounded-xl border border-teal-900/35 object-cover"
          />
          {onImageUrlChange && (
            <button
              type="button"
              onClick={() => onImageUrlChange("")}
              className="absolute top-2 right-2 bg-black/80 text-white px-2.5 py-1 rounded-full text-xs cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      )}

      {showEmojiPicker && (
        <div className="mb-3 p-2.5 rounded-xl border border-teal-500/25 bg-[#07151a] flex flex-wrap gap-1.5">
          {EMOJI_LIST.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => insertAtCursor(emoji)}
              className="w-8 h-8 rounded-lg hover:bg-teal-500/20 flex items-center justify-center text-lg transition cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-rose-400 text-sm mb-2">{error}</p>}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-teal-900/25">
        <div className="flex items-center gap-1 shrink-0">
          {allowImage && onImageUrlChange && (
            <label
              className="cursor-pointer text-teal-400 hover:bg-teal-500/10 p-2 rounded-full transition"
              title="Attach image"
            >
              {uploadingImage ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <ImagePlus size={20} />
              )}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingImage}
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
          )}

          <button
            type="button"
            onClick={() => setShowEmojiPicker((prev) => !prev)}
            className={`p-2 rounded-full transition cursor-pointer ${
              showEmojiPicker
                ? "bg-teal-500/20 text-teal-300"
                : "text-teal-400 hover:bg-teal-500/10"
            }`}
            title="Insert emoji"
          >
            <Smile size={20} />
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`text-xs tabular-nums ${
              isOverLimit ? "text-rose-500 font-bold" : "text-slate-500"
            }`}
          >
            {value.length}/{maxLength}
          </span>
          <button
            type="submit"
            disabled={!canSubmit}
            className="px-5 py-2 rounded-full bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-bold text-sm transition cursor-pointer shrink-0"
          >
            {submitting ? submittingLabel : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
