import { Link } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export interface PostItem {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  likesCount: number;
  isLiked: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
}

interface Props {
  post: PostItem;
  onUpdate: (updated: PostItem) => void;
  onDelete: (id: string) => void;
}

export function PostCard({ post, onUpdate, onDelete }: Props) {
  const { user } = useAuth();

  const toggleLike = async () => {
    if (post.isLiked) {
      await api.delete(`/posts/${post.id}/like`);
      onUpdate({ ...post, isLiked: false, likesCount: Math.max(0, post.likesCount - 1) });
    } else {
      await api.post(`/posts/${post.id}/like`);
      onUpdate({ ...post, isLiked: true, likesCount: post.likesCount + 1 });
    }
  };

  const handleDelete = async () => {
    await api.delete(`/posts/${post.id}`);
    onDelete(post.id);
  };

  return (
    <article className="border-b border-zinc-800 p-4 hover:bg-zinc-950/60 transition">
      <div className="flex gap-3">
        <Link to={`/profile/${post.author.username}`}>
          <img
            src={post.author.avatarUrl || `https://api.dicebear.com/9.x/identicon/svg?seed=${post.author.username}`}
            alt={post.author.displayName}
            className="w-10 h-10 rounded-full object-cover bg-zinc-800"
          />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 truncate">
              <Link to={`/profile/${post.author.username}`} className="font-bold hover:underline truncate">
                {post.author.displayName}
              </Link>
              <span className="text-zinc-500 text-sm truncate">@{post.author.username}</span>
              <span className="text-zinc-600 text-xs">
                · {new Date(post.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
              </span>
            </div>
            {user?.id === post.author.id && (
              <button
                onClick={handleDelete}
                className="text-zinc-500 hover:text-red-500 transition p-1"
                title="Delete post"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>

          <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px]">{post.content}</p>

          {post.imageUrl && (
            <img
              src={post.imageUrl}
              alt="Post attachment"
              className="mt-3 rounded-2xl max-h-96 w-full object-cover border border-zinc-800"
            />
          )}

          <div className="mt-3 flex items-center gap-6">
            <button
              onClick={toggleLike}
              className={`flex items-center gap-1.5 text-sm transition ${
                post.isLiked ? 'text-pink-500' : 'text-zinc-500 hover:text-pink-500'
              }`}
            >
              <Heart size={18} fill={post.isLiked ? 'currentColor' : 'none'} />
              <span>{post.likesCount}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}