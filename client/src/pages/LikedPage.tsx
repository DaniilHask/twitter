import { useCallback, useState } from 'react';
import { Heart, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { PostCard, type PostItem } from '../components/PostCard';
import { useInfiniteScroll, type PaginatedResponse } from '../hooks/useInfiniteScroll';

const PAGE_LIMIT = 10;

export function LikedPage() {
  const [total, setTotal] = useState(0);

  const fetchLikedPage = useCallback(async (pageNum: number) => {
    const { data } = await api.get<PaginatedResponse<PostItem> | PostItem[]>(
      `/posts/liked?page=${pageNum}&limit=${PAGE_LIMIT}`,
    );

    if (Array.isArray(data)) {
      if (pageNum === 1) setTotal(data.length);
      return data;
    }

    const items = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.data)
        ? data.data
        : [];

    if (typeof data?.meta?.total === 'number') {
      setTotal(data.meta.total);
    } else if (pageNum === 1) {
      setTotal(items.length);
    }

    return data;
  }, []);

  const {
    items: posts,
    setItems: setPosts,
    hasMore,
    loading,
    loadingMore,
    loadMore,
  } = useInfiniteScroll<PostItem>({
    fetchPage: fetchLikedPage,
    limit: PAGE_LIMIT,
    autoLoad: false,
  });

  const handleRemoveFromLiked = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
  };

  return (
    <div>
      <header className="sticky top-0 z-10 bg-[#050f13]/85 backdrop-blur-xl border-b border-teal-900/35 px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <Heart size={18} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-white truncate">
              Favorites
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {loading
                ? 'Loading favorites...'
                : `${total} ${total === 1 ? 'post' : 'posts'} you liked`}
            </p>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-400">
          Loading liked posts...
        </div>
      ) : posts.length === 0 ? (
        <div className="p-8 text-center space-y-1.5">
          <p className="text-slate-300 font-medium">
            You haven&apos;t liked any posts yet.
          </p>
          <p className="text-xs text-slate-500">
            Tap the heart icon on any post to save it here.
          </p>
        </div>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onUpdate={(updated) => {
              if (!updated.isLiked) {
                handleRemoveFromLiked(updated.id);
              } else {
                setPosts((prev) =>
                  prev.map((p) => (p.id === updated.id ? updated : p)),
                );
              }
            }}
            onDelete={handleRemoveFromLiked}
          />
        ))
      )}

      {!loading && hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="w-full py-4 text-sky-400 hover:bg-[#07151a]/60 disabled:opacity-50 transition text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {loadingMore && <Loader2 size={15} className="animate-spin" />}
          <span>{loadingMore ? 'Loading...' : 'Load more'}</span>
        </button>
      )}
    </div>
  );
}
