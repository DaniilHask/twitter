import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Hash } from "lucide-react";
import { api } from "../api/client";
import { PostCard, type PostItem } from "../components/PostCard";

export function HashtagPage() {
  const { tag } = useParams<{ tag: string }>();
  const normalizedTag = decodeURIComponent(tag || "")
    .replace(/^#/, "")
    .trim()
    .toLowerCase();

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadTagPosts = async (pageNum = 1, append = false) => {
    if (!normalizedTag) {
      setPosts([]);
      setTotal(0);
      setHasMore(false);
      setLoading(false);
      return;
    }

    if (!append) setLoading(true);
    try {
      const { data } = await api.get(
        `/posts/hashtag/${encodeURIComponent(normalizedTag)}?page=${pageNum}&limit=10`,
      );
      const items: PostItem[] = Array.isArray(data?.items) ? data.items : [];
      setPosts((prev) => (append ? [...prev, ...items] : items));
      setTotal(Number(data?.meta?.total) || items.length);
      setHasMore(pageNum < (Number(data?.meta?.totalPages) || 1));
    } catch {
      if (!append) {
        setPosts([]);
        setTotal(0);
      }
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fetchInitial = async () => {
      if (!normalizedTag) {
        if (!cancelled) {
          setPage(1);
          setPosts([]);
          setTotal(0);
          setHasMore(false);
          setLoading(false);
        }
        return;
      }

      try {
        const { data } = await api.get(
          `/posts/hashtag/${encodeURIComponent(normalizedTag)}?page=1&limit=10`,
        );
        if (cancelled) return;
        const items: PostItem[] = Array.isArray(data?.items) ? data.items : [];
        setPage(1);
        setPosts(items);
        setTotal(Number(data?.meta?.total) || items.length);
        setHasMore(1 < (Number(data?.meta?.totalPages) || 1));
      } catch {
        if (cancelled) return;
        setPage(1);
        setPosts([]);
        setTotal(0);
        setHasMore(false);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchInitial();

    return () => {
      cancelled = true;
    };
  }, [normalizedTag]);

  return (
    <div>
      <header className="sticky top-0 z-10 bg-[#050f13]/85 backdrop-blur-xl border-b border-teal-900/35 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="p-2 rounded-full text-slate-400 hover:text-teal-300 hover:bg-[#08171c] transition shrink-0"
            title="Back to feed"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-bold text-lg text-slate-100 truncate">
              <Hash size={18} className="text-sky-400 shrink-0" />
              <span className="truncate">#{normalizedTag || "hashtag"}</span>
            </div>
            <div className="text-xs text-slate-400">
              {loading
                ? "Loading posts..."
                : `${total} ${total === 1 ? "post" : "posts"}`}
            </div>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-400">
          Loading posts for #{normalizedTag}...
        </div>
      ) : posts.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <p className="text-slate-300 font-medium">
            No posts found with #{normalizedTag}
          </p>
          <p className="text-xs text-slate-500">
            Be the first to publish a post with this hashtag.
          </p>
        </div>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onUpdate={(updated) =>
              setPosts((prev) =>
                prev.map((p) => (p.id === updated.id ? updated : p)),
              )
            }
            onDelete={(id) =>
              setPosts((prev) => prev.filter((p) => p.id !== id))
            }
          />
        ))
      )}

      {hasMore && (
        <button
          type="button"
          onClick={() => {
            const next = page + 1;
            setPage(next);
            void loadTagPosts(next, true);
          }}
          className="w-full py-4 text-sky-400 hover:bg-[#07151a]/60 transition text-sm font-medium cursor-pointer"
        >
          Load more
        </button>
      )}
    </div>
  );
}