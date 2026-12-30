import { useCallback, useEffect, useState, useRef, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Home } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth"
import { PostCard, type PostItem } from "../components/PostCard";
import { ComposerInput } from "../components/ComposerInput";

export function FeedPage() {
  const { socket } = useAuth();
  const [searchParams] = useSearchParams();
  const targetPostId = searchParams.get("post");
  const targetCommentId = searchParams.get("comment");

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [feedLoaded, setFeedLoaded] = useState(false);

  const loadFeed = useCallback(async (pageNum = 1, append = false) => {
    const { data } = await api.get(`/posts/feed?page=${pageNum}&limit=10`);
    setPosts((prev) => (append ? [...prev, ...data.items] : data.items));
    setHasMore(pageNum < data.meta.totalPages);
    setFeedLoaded(true);
  }, []);

  useEffect(() => {
    void (async () => {
      await loadFeed(1);
    })();
  }, [loadFeed]);

  useEffect(() => {
    if (!feedLoaded || !targetPostId) return;
    if (posts.some((p) => p.id === targetPostId)) return;

    let active = true;
    api
      .get<{ items?: PostItem[] } | PostItem[]>("/posts?page=1&limit=50")
      .then(({ data }) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : (data?.items ?? []);
        const found = list.find((p) => p.id === targetPostId);
        if (found) {
          setPosts((prev) =>
            prev.some((p) => p.id === found.id) ? prev : [found, ...prev],
          );
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [feedLoaded, targetPostId, posts]);

  const scrolledPostRef = useRef<string | null>(null);

  useEffect(() => {
    if (!targetPostId) {
      scrolledPostRef.current = null;
      return;
    }
    if (scrolledPostRef.current === targetPostId) return;

    const el = document.querySelector<HTMLElement>(
      `[data-post-id="${CSS.escape(targetPostId)}"]`,
    );
    if (el) {
      scrolledPostRef.current = targetPostId;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [targetPostId, posts]);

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
    } catch (err: unknown) {
      const message =
        typeof err === "object" && err !== null && "response" in err
          ? (
              err as {
                response?: {
                  data?: {
                    message?: string;
                    errors?: Array<{ message?: string }>;
                  };
                };
              }
            ).response?.data?.errors?.[0]?.message ||
            (
              err as {
                response?: { data?: { message?: string } };
              }
            ).response?.data?.message
          : undefined;
      setError(message || "Error publishing post");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-slate-100">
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

      {posts.map((post) => {
        const isTargetPost = Boolean(targetPostId && post.id === targetPostId);
        return (
          <div key={post.id} data-post-id={post.id}>
            <PostCard
              post={post}
              autoOpenComments={isTargetPost}
              focusCommentId={isTargetPost ? targetCommentId : null}
              onUpdate={(updated) =>
                setPosts((prev) =>
                  prev.map((p) => (p.id === updated.id ? updated : p)),
                )
              }
              onDelete={(id) =>
                setPosts((prev) => prev.filter((p) => p.id !== id))
              }
            />
          </div>
        );
      })}

      {hasMore && (
        <button
          type="button"
          onClick={() => {
            const next = page + 1;
            setPage(next);
            void loadFeed(next, true);
          }}
          className="w-full py-4 text-teal-400 hover:bg-[#07151a]/60 transition text-sm font-medium cursor-pointer"
        >
          Load more
        </button>
      )}
    </div>
  );
}
