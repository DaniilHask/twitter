import { useEffect, useState, type FormEvent, type ChangeEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PostCard, type PostItem } from '../components/PostCard';

export function FeedPage() {
  const { socket } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');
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
      setPosts((prev) => (prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev]));
    };
    socket.on('post:new', handleNewPost);
    return () => {
      socket.off('post:new', handleNewPost);
    };
  }, [socket]);

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);
    const { data } = await api.post('/upload', formData);
    setImageUrl(data.url);
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post<PostItem>('/posts', {
        content,
        imageUrl: imageUrl || undefined,
      });
      setPosts((prev) => [data, ...prev]);
      setContent('');
      setImageUrl('');
    } catch (err: any) {
      setError(err.response?.data?.errors?.[0]?.message || err.response?.data?.message || 'Error publishing post');
    }
  };

  return (
    <div>
      <header className="sticky top-0 bg-black/80 backdrop-blur border-b border-zinc-800 px-4 py-3 font-bold text-xl">
        Main feed
      </header>

      <form onSubmit={handleCreatePost} className="border-b border-zinc-800 p-4">
        <textarea
          rows={3}
          placeholder="What's new?"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full bg-transparent resize-none outline-none text-lg placeholder-zinc-600"
        />

        {imageUrl && (
          <div className="relative mb-3">
            <img src={imageUrl} alt="Preview" className="max-h-60 rounded-xl border border-zinc-800" />
            <button
              type="button"
              onClick={() => setImageUrl('')}
              className="absolute top-2 right-2 bg-black/80 text-white px-2 py-1 rounded-full text-xs"
            >
              Remove
            </button>
          </div>
        )}

        {error && <p className="text-red-400 text-sm mb-2">{error}</p>}

        <div className="flex items-center justify-between pt-2 border-t border-zinc-900">
          <label className="cursor-pointer text-sky-500 hover:bg-sky-500/10 p-2 rounded-full transition">
            <ImagePlus size={20} />
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>

          <div className="flex items-center gap-3">
            <span className={`text-xs ${content.length > 280 ? 'text-red-500 font-bold' : 'text-zinc-500'}`}>
              {content.length}/280
            </span>
            <button
              type="submit"
              disabled={!content.trim()}
              className="px-5 py-2 rounded-full bg-sky-500 hover:bg-sky-600 disabled:opacity-40 font-bold text-sm transition"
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
          onUpdate={(updated) => setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))}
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
          className="w-full py-4 text-sky-500 hover:bg-zinc-950 transition text-sm font-medium"
        >
          Load more
        </button>
      )}
    </div>
  );
}