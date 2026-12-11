import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
      <div className="sticky top-0 bg-black/80 backdrop-blur border-b border-zinc-800 p-4 space-y-3">
        <input
          type="text"
          placeholder="Search posts or users..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full px-4 py-2.5 rounded-full bg-zinc-900 border border-zinc-800 focus:border-sky-500 outline-none"
        />
        <div className="flex gap-4 text-sm font-bold">
          <button
            onClick={() => setTab('posts')}
            className={`pb-2 border-b-2 ${tab === 'posts' ? 'border-sky-500 text-white' : 'border-transparent text-zinc-500'}`}
          >
            Posts
          </button>
          <button
            onClick={() => setTab('users')}
            className={`pb-2 border-b-2 ${tab === 'users' ? 'border-sky-500 text-white' : 'border-transparent text-zinc-500'}`}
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
              className="flex items-center gap-3 p-4 border-b border-zinc-800 hover:bg-zinc-950 transition"
            >
              <img
                src={u.avatarUrl || `https://api.dicebear.com/9.x/identicon/svg?seed=${u.username}`}
                alt={u.displayName}
                className="w-11 h-11 rounded-full object-cover"
              />
              <div>
                <div className="font-bold">{u.displayName}</div>
                <div className="text-sm text-zinc-500">@{u.username}</div>
                {u.bio && <p className="text-sm text-zinc-300 mt-1">{u.bio}</p>}
              </div>
            </Link>
          ))}
    </div>
  );
}