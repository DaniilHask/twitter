import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { ImagePlus, Smile } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { PostCard, type PostItem } from "../components/PostCard";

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

export function FeedPage() {
  const { socket } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number>(-1);
  const [mentionUsers, setMentionUsers] = useState<MentionUser[]>([]);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);

  const loadFeed = async (pageNum = 1, append = false) => {
    const { data } = await api.get(`/posts/feed?page=${pageNum}&limit=10`);
    setPosts((prev) => (append ? [...prev, ...data.items] : data.items));
    setHasMore(pageNum < data.meta.totalPages);
  };

  useEffect(() => {
    loadFeed(1);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNewPost = (newPost: PostItem) => {
      setPosts((prev) =>
        prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev],
      );
    };
    socket.on("post:new", handleNewPost);
    return () => {
      socket.off("post:new", handleNewPost);
    };
  }, [socket]);

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionUsers([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await api.get(
          `/users/search?q=${encodeURIComponent(mentionQuery)}`,
        );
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
          const list = Array.isArray(fallback.data)
            ? fallback.data
            : (fallback.data?.items ?? []);
          setMentionUsers(list.slice(0, 6));
          setSelectedMentionIndex(0);
        } catch {
          setMentionUsers([]);
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [mentionQuery]);

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursorPos = e.target.selectionStart ?? value.length;
    setContent(value);

    const textBeforeCursor = value.slice(0, cursorPos);
    const match = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);

    if (match) {
      const query = match[1];
      const atIndex = textBeforeCursor.lastIndexOf("@");
      setMentionQuery(query);
      setMentionStartIndex(atIndex);
    } else {
      setMentionQuery(null);
      setMentionStartIndex(-1);
    }
  };

  const insertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((prev) => prev + emoji);
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const nextValue = content.slice(0, start) + emoji + content.slice(end);
    setContent(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextPos = start + emoji.length;
      textarea.setSelectionRange(nextPos, nextPos);
    });
  };

  const selectMention = (username: string) => {
    const textarea = textareaRef.current;
    const cursorPos = textarea?.selectionStart ?? content.length;

    if (mentionStartIndex >= 0) {
      const before = content.slice(0, mentionStartIndex);
      const after = content.slice(cursorPos);
      const inserted = `@${username} `;
      const nextValue = before + inserted + after;
      setContent(nextValue);

      requestAnimationFrame(() => {
        if (textarea) {
          textarea.focus();
          const nextPos = before.length + inserted.length;
          textarea.setSelectionRange(nextPos, nextPos);
        }
      });
    }

    setMentionQuery(null);
    setMentionStartIndex(-1);
    setMentionUsers([]);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery === null || mentionUsers.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedMentionIndex((prev) => (prev + 1) % mentionUsers.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedMentionIndex(
        (prev) => (prev - 1 + mentionUsers.length) % mentionUsers.length,
      );
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      selectMention(mentionUsers[selectedMentionIndex].username);
    } else if (e.key === "Escape") {
      setMentionQuery(null);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("image", file);
    const { data } = await api.post("/upload", formData);
    setImageUrl(data.url);
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.post<PostItem>("/posts", {
        content,
        imageUrl: imageUrl || undefined,
      });
      setPosts((prev) => [data, ...prev]);
      setContent("");
      setImageUrl("");
      setShowEmojiPicker(false);
      setMentionQuery(null);
    } catch (err: any) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          "Error publishing post",
      );
    }
  };

  return (
    <div>
      <header className="sticky top-0 z-10 bg-black/80 backdrop-blur border-b border-teal-900/35 px-4 py-3 font-bold text-xl">
        Main feed
      </header>

      <form
        onSubmit={handleCreatePost}
        className="relative border-b border-teal-900/35 p-4"
      >
        <textarea
          ref={textareaRef}
          rows={3}
          placeholder="What's new? Use @username to mention someone..."
          value={content}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          className="w-full bg-transparent resize-none outline-none text-lg placeholder-slate-500 text-slate-100"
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
                  className="w-8 h-8 rounded-full object-cover border border-teal-500/20 bg-[#08171c]"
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

        {imageUrl && (
          <div className="relative mb-3">
            <img
              src={imageUrl}
              alt="Preview"
              className="max-h-60 rounded-xl border border-teal-900/35"
            />
            <button
              type="button"
              onClick={() => setImageUrl("")}
              className="absolute top-2 right-2 bg-black/80 text-white px-2.5 py-1 rounded-full text-xs cursor-pointer"
            >
              Remove
            </button>
          </div>
        )}

        {showEmojiPicker && (
          <div className="mb-3 p-2.5 rounded-xl border border-teal-500/25 bg-[#07151a] flex flex-wrap gap-1.5">
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertEmoji(emoji)}
                className="w-8 h-8 rounded-lg hover:bg-teal-500/20 flex items-center justify-center text-lg transition cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {error && <p className="text-rose-400 text-sm mb-2">{error}</p>}

        <div className="flex items-center justify-between pt-2 border-t border-teal-900/25">
          <div className="flex items-center gap-1">
            <label
              className="cursor-pointer text-teal-400 hover:bg-teal-500/10 p-2 rounded-full transition"
              title="Attach image"
            >
              <ImagePlus size={20} />
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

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

          <div className="flex items-center gap-3">
            <span
              className={`text-xs ${content.length > 280 ? "text-rose-500 font-bold" : "text-slate-500"}`}
            >
              {content.length}/280
            </span>
            <button
              type="submit"
              disabled={!content.trim()}
              className="px-5 py-2 rounded-full bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              Publish
            </button>
          </div>
        </div>
      </form>

      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onUpdate={(updated) =>
            setPosts((prev) =>
              prev.map((p) => (p.id === updated.id ? updated : p)),
            )
          }
          onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
        />
      ))}

      {hasMore && (
        <button
          onClick={() => {
            const next = page + 1;
            setPage(next);
            loadFeed(next, true);
          }}
          className="w-full py-4 text-teal-400 hover:bg-[#07151a]/60 transition text-sm font-medium cursor-pointer"
        >
          Load more
        </button>
      )}
    </div>
  );
}
