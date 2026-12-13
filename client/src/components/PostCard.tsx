import { Link } from "react-router-dom";
import { Heart, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export interface PostItem {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  likesCount: number;
  isLiked: boolean;
  postedAsGroup?: boolean;
  groupId?: string | null;
  group?: {
    id: string;
    name: string;
    slug?: string;
    avatarUrl?: string | null;
    ownerId?: string;
  } | null;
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
  onSelectHashtag?: (tag: string) => void;
}

function renderContentWithMentionsAndTags(
  text: string,
  onSelectHashtag?: (tag: string) => void,
) {
  const parts = text.split(
    /(@[a-zA-Z0-9_]+|#[a-zA-Z0-9_а-яА-ЯёЁіІїЇєЄґҐ]+)/g,
  );

  return parts.map((part, index) => {
    if (/^@[a-zA-Z0-9_]+$/.test(part)) {
      const username = part.slice(1);
      return (
        <Link
          key={`mention-${username}-${index}`}
          to={`/profile/${username}`}
          className="text-sky-400 hover:text-sky-300 hover:underline font-medium"
        >
          {part}
        </Link>
      );
    }

    if (/^#[a-zA-Z0-9_а-яА-ЯёЁіІїЇєЄґҐ]+$/.test(part)) {
      const tag = part.slice(1).toLowerCase();

      if (onSelectHashtag) {
        return (
          <button
            key={`tag-${tag}-${index}`}
            type="button"
            onClick={() => onSelectHashtag(tag)}
            className="text-sky-400 hover:text-sky-300 hover:underline font-medium inline cursor-pointer"
          >
            {part}
          </button>
        );
      }

      return (
        <Link
          key={`tag-${tag}-${index}`}
          to={`/hashtag/${encodeURIComponent(tag)}`}
          className="text-sky-400 hover:text-sky-300 hover:underline font-medium"
        >
          {part}
        </Link>
      );
    }

    return part;
  });
}

export function PostCard({ post, onUpdate, onDelete, onSelectHashtag }: Props) {
  const { user } = useAuth();
  const isGroupPost = Boolean(post.postedAsGroup && post.group);
  const displayName = isGroupPost ? post.group!.name : post.author.displayName;
  const handle = isGroupPost
    ? post.group!.slug || post.group!.name.toLowerCase().replace(/\s+/g, "_")
    : post.author.username;

  const avatarSrc = isGroupPost
    ? post.group!.avatarUrl ||
      `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(post.group!.name)}`
    : post.author.avatarUrl ||
      `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(post.author.username)}`;

  const targetLink = isGroupPost
    ? `/groups/${post.group!.id}`
    : `/profile/${post.author.username}`;

  const safeLikesCount = Number(post.likesCount) || 0;

  const toggleLike = async () => {
    const currentLikes = Number(post.likesCount) || 0;
    if (post.isLiked) {
      await api.delete(`/posts/${post.id}/like`);
      onUpdate({
        ...post,
        isLiked: false,
        likesCount: Math.max(0, currentLikes - 1),
      });
    } else {
      await api.post(`/posts/${post.id}/like`);
      onUpdate({ ...post, isLiked: true, likesCount: currentLikes + 1 });
    }
  };

  const handleDelete = async () => {
    await api.delete(`/posts/${post.id}`);
    onDelete(post.id);
  };

  const canDelete = Boolean(
    user &&
      (user.id === post.author.id ||
        (isGroupPost && user.id === post.group?.ownerId)),
  );

  return (
    <article className="border-b border-teal-900/25 p-4 hover:bg-[#07151a]/50 transition">
      <div className="flex gap-3">
        <Link to={targetLink} className="shrink-0">
          <img
            src={avatarSrc}
            alt={displayName}
            className={`w-10 h-10 object-cover bg-[#08171c] border border-teal-500/20 ${
              isGroupPost ? "rounded-xl" : "rounded-full"
            }`}
          />
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 truncate">
              <Link
                to={targetLink}
                className="font-bold text-slate-100 hover:text-teal-300 hover:underline truncate"
              >
                {displayName}
              </Link>
              <span className="text-slate-400 text-sm truncate">@{handle}</span>
              <span className="text-slate-500 text-xs shrink-0">
                ·{" "}
                {new Date(post.createdAt).toLocaleString([], {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </div>

            {canDelete && (
              <button
                onClick={handleDelete}
                title="Delete post"
                className="text-slate-500 hover:text-rose-500 p-1.5 rounded-full hover:bg-rose-500/10 transition cursor-pointer shrink-0"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>

          <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] text-slate-100">
            {renderContentWithMentionsAndTags(post.content, onSelectHashtag)}
          </p>

          {post.imageUrl && (
            <img
              src={post.imageUrl}
              alt="Post attachment"
              className="mt-3 rounded-2xl max-h-96 w-full object-cover border border-teal-900/35"
            />
          )}

          <div className="mt-3 flex items-center gap-6">
            <button
              onClick={toggleLike}
              className={`flex items-center gap-1.5 text-sm transition cursor-pointer ${
                post.isLiked
                  ? "text-rose-500"
                  : "text-slate-400 hover:text-rose-400"
              }`}
            >
              <Heart size={18} fill={post.isLiked ? "currentColor" : "none"} />
              <span>{safeLikesCount}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
