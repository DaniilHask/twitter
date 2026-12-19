import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { Home } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { PostCard, type PostItem } from "../components/PostCard";
import { ComposerInput } from "../components/ComposerInput";

export function FeedPage() {
  const { socket } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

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

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setError("");
    setSubmitting(true);
    try {
      const { data } = await api.post<PostItem>("/posts", {
        content,
        imageUrl: imageUrl || undefined,
      });
      setPosts((prev) =>
        prev.some((p) => p.id === data.id) ? prev : [data, ...prev],
      );
      setContent("");
      setImageUrl("");
    } catch (err: any) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          "Error publishing post",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-slate-100">
      {" "}
      <header className="sticky top-0 z-10 bg-[#050f13]/85 backdrop-blur-xl border-b border-teal-900/35 px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <Home size={18} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-white truncate">
              Main feed
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Latest posts from the community
            </p>
          </div>
        </div>
      </header>
      <ComposerInput
        value={content}
        onChange={setContent}
        imageUrl={imageUrl}
        onImageUrlChange={setImageUrl}
        onSubmit={handleCreatePost}
        placeholder="What's new? Use @username or #hashtag..."
        submitLabel="Publish"
        submittingLabel="Publishing..."
        submitting={submitting}
        error={error}
        onError={setError}
        className="border-b border-teal-900/35 p-4"
      />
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
