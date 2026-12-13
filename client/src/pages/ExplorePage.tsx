import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../api/client';
import { PostCard, type PostItem } from '../components/PostCard';

export function ExplorePage() {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'posts' | 'users'>('posts');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (tab === 'posts') {
        const { data } = await api.get(`/posts?search=${encodeURIComponent(query)}`);
        setPosts(data.items);
      } else {
        const { data } = await api.get(`/users?search=${encodeURIComponent(query)}`);
        setUsers(data);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, tab]);

  return (
    <div>
      <div className="sticky top-0 z-10 bg-[#050f13]/85 backdrop-blur-xl border-b border-teal-900/35 p-4 space-y-3">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search posts or users..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#07151a] border border-teal-900/40 text-slate-100 placeholder-slate-500 focus:border-teal-400/50 focus:ring-1 focus:ring-teal-400/20 outline-none transition"
          />
        </div>

        <div className="flex gap-6 text-sm font-semibold">
          <button
            type="button"
            onClick={() => setTab('posts')}
            className={`pb-2 border-b-2 transition cursor-pointer ${
              tab === 'posts'
                ? 'border-teal-400 text-teal-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Posts
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`pb-2 border-b-2 transition cursor-pointer ${
              tab === 'users'
                ? 'border-teal-400 text-teal-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Users
          </button>
        </div>
      </div>

      {tab === 'posts'
        ? posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onUpdate={(u) => setPosts((prev) => prev.map((p) => (p.id === u.id ? u : p)))}
              onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
            />
          ))
        : users.map((u) => (
            <Link
              key={u.id}
              to={`/profile/${u.username}`}
              className="flex items-center gap-3.5 p-4 border-b border-teal-900/25 hover:bg-[#07151a]/50 transition"
            >
              <img
                src={u.avatarUrl || `https://api.dicebear.com/9.x/identicon/svg?seed=${u.username}`}
                alt={u.displayName}
                className="w-11 h-11 rounded-full object-cover bg-[#08171c] border border-teal-500/20 shrink-0"
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-100 truncate">{u.displayName}</div>
                <div className="text-sm text-teal-400/75 truncate">@{u.username}</div>
                {u.bio && <p className="text-sm text-slate-300 mt-1 break-words">{u.bio}</p>}
              </div>
            </Link>
          ))}
    </div>
  );
}