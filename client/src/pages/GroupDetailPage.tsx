import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { useParams } from 'react-router-dom';
import {
  Crown,
  Users,
  Lock,
  Settings,
  Camera,
  Image as ImageIcon,
  ShieldCheck,
  ImagePlus,
  Smile,
} from 'lucide-react';
import { api } from '../api/client';
import { PostCard, type PostItem } from '../components/PostCard';

interface MentionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
}

type GroupPostItem = PostItem & {
  postedAsGroup?: boolean;
  groupId?: string | null;
  group?: {
    id: string;
    name: string;
    slug?: string;
    avatarUrl?: string | null;
  } | null;
};

const EMOJI_LIST = [
  '😀',
  '😂',
  '🥹',
  '😍',
  '😎',
  '🤔',
  '🔥',
  '❤️',
  '👍',
  '👏',
  '🙌',
  '🎉',
  '✨',
  '🚀',
  '💯',
  '👀',
  '😢',
  '😡',
  '🤯',
  '🥳',
  '🤝',
  '💡',
  '⚡',
  '🌟',
];

export function GroupDetailPage() {
  const { id } = useParams();
  const [group, setGroup] = useState<any>(null);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number>(-1);
  const [mentionUsers, setMentionUsers] = useState<MentionUser[]>([]);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadGroup = async () => {
    if (!id) return;
    const { data } = await api.get(`/groups/${id}`);
    setGroup(data);
    setName(data.name || '');
    setDescription(data.description || '');
    setAvatarUrl(data.avatarUrl || '');
    setBannerUrl(data.bannerUrl || '');
  };

  useEffect(() => {
    loadGroup();
  }, [id]);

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
      const atIndex = textBeforeCursor.lastIndexOf('@');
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

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedMentionIndex((prev) => (prev + 1) % mentionUsers.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedMentionIndex(
        (prev) => (prev - 1 + mentionUsers.length) % mentionUsers.length,
      );
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      selectMention(mentionUsers[selectedMentionIndex].username);
    } else if (e.key === 'Escape') {
      setMentionQuery(null);
    }
  };

  const handlePostImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post('/upload', fd);
      setImageUrl(data.url);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to upload image');
    }
  };

  const handleToggleMembership = async () => {
    if (!group) return;
    if (group.isMember) {
      await api.delete(`/groups/${group.id}/leave`);
    } else {
      await api.post(`/groups/${group.id}/join`);
    }
    await loadGroup();
  };

  const uploadGroupMedia = async (
    e: ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post('/upload', fd);
      setter(data.url);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to upload image');
    }
  };

  const handleSaveGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!group || !name.trim()) return;
    setSavingSettings(true);
    setError('');
    try {
      await api.patch(`/groups/${group.id}`, {
        name: name.trim(),
        description,
        avatarUrl: avatarUrl || null,
        bannerUrl: bannerUrl || null,
      });
      setEditing(false);
      await loadGroup();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to update group');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!group || (!content.trim() && !imageUrl) || posting) return;
    setPosting(true);
    setError('');
    try {
      const { data } = await api.post(`/groups/${group.id}/posts`, {
        content: content.trim(),
        imageUrl: imageUrl || undefined,
      });
      const normalizedPost: GroupPostItem = {
        ...data,
        postedAsGroup: true,
        groupId: group.id,
        group: {
          id: group.id,
          name: group.name,
          slug: group.slug,
          avatarUrl: group.avatarUrl,
        },
      };
      setContent('');
      setImageUrl('');
      setShowEmojiPicker(false);
      setMentionQuery(null);
      setGroup((prev: any) =>
        prev ? { ...prev, posts: [normalizedPost, ...(prev.posts || [])] } : prev,
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.errors?.[0]?.message ||
          err?.response?.data?.message ||
          'Failed to publish group post',
      );
    } finally {
      setPosting(false);
    }
  };

  if (!group) {
    return (
      <div className="p-8 flex items-center gap-3 text-sm text-slate-400">
        <span className="h-2 w-2 rounded-full bg-teal-400 animate-pulse" />
        <span>Loading group...</span>
      </div>
    );
  }

  const activeBanner = editing ? bannerUrl : group.bannerUrl;
  const activeAvatar = editing ? avatarUrl : group.avatarUrl;

  return (
    <div className="min-h-screen text-slate-100">
      <div className="relative z-0 h-44 sm:h-48 bg-gradient-to-r from-[#071e26] via-[#06151b] to-[#08242c] border-b border-teal-900/35 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-teal-500/12 blur-2xl"
        />
        {activeBanner && (
          <img
            src={activeBanner}
            alt={`${group.name} banner`}
            className="block w-full h-full object-cover"
          />
        )}
      </div>

      <div className="relative px-4 sm:px-6 pb-5 border-b border-teal-900/35 bg-[#050f13]">
        <div className="flex justify-between items-end mb-3.5 gap-3">
          <div className="relative z-20 -mt-12 h-24 w-24 rounded-2xl border-4 border-[#050f13] ring-2 ring-teal-400/35 bg-[#08171c] flex items-center justify-center overflow-hidden shadow-[0_12px_30px_-8px_rgba(0,0,0,0.9)] shrink-0">
            {activeAvatar ? (
              <img
                src={activeAvatar}
                alt={group.name}
                className="w-full h-full object-cover bg-[#08171c]"
              />
            ) : (
              <span className="text-2xl font-bold text-teal-300 uppercase">
                {group.name.slice(0, 1)}
              </span>
            )}
          </div>

          <div className="relative z-10 flex items-center gap-2 pt-3">
            {group.isOwner ? (
              <button
                type="button"
                onClick={() => setEditing((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#08171c] border border-teal-500/25 hover:border-teal-400/50 hover:bg-[#0b1f26] font-semibold text-sm text-teal-100 transition-colors cursor-pointer"
              >
                <Settings size={15} className="text-teal-400" />
                <span>{editing ? 'Close Settings' : 'Edit Group'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleToggleMembership}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  group.isMember
                    ? 'bg-[#08171c] border border-teal-500/25 text-slate-200 hover:border-rose-500/40 hover:text-rose-200'
                    : 'bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950'
                }`}
              >
                {group.isMember ? 'Leave Group' : 'Join Group'}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {group.name}
          </h1>
          {group.isOwner && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-medium">
              <Crown size={12} />
              <span>Creator</span>
            </span>
          )}
        </div>

        {group.description && (
          <p className="text-sm text-slate-300 mt-2 leading-relaxed max-w-2xl">
            {group.description}
          </p>
        )}

        <div className="flex items-center gap-4 text-xs text-slate-400 mt-3 pt-3 border-t border-teal-900/25">
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} className="text-teal-400" />
            {group.membersCount} members
          </span>
          {group.owner && <span>Creator: @{group.owner.username}</span>}
        </div>
      </div>

      {group.isOwner && editing && (
        <form
          onSubmit={handleSaveGroup}
          className="p-4 sm:p-6 border-b border-teal-900/35 bg-[#07151a]/90 space-y-3.5"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-300">
            Group Branding &amp; Info
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-950/50 border-l-4 border-rose-500 text-rose-200 text-sm">
              {error}
            </div>
          )}

          <input
            type="text"
            placeholder="Group name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none"
            required
          />

          <textarea
            placeholder="Group description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none resize-none"
          />

          <div className="flex flex-wrap gap-3 text-xs font-medium">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#050e12] border border-teal-500/25 text-teal-300 hover:border-teal-400/50 cursor-pointer transition-colors">
              <Camera size={14} />
              <span>Change group avatar</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => uploadGroupMedia(e, setAvatarUrl)}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#050e12] border border-teal-500/25 text-teal-300 hover:border-teal-400/50 cursor-pointer transition-colors">
              <ImageIcon size={14} />
              <span>Change group banner</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => uploadGroupMedia(e, setBannerUrl)}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save Group'}
            </button>
          </div>
        </form>
      )}

      {group.isOwner ? (
        <form
          onSubmit={handleCreatePost}
          className="relative border-b border-teal-900/35 p-4 sm:px-6 bg-[#07151a]/60"
        >
          <div className="flex items-center gap-2 text-xs text-teal-300 font-medium mb-2">
            <ShieldCheck size={14} />
            <span>Posting as {group.name}</span>
          </div>

          <textarea
            ref={textareaRef}
            rows={3}
            placeholder={`Write a post on behalf of ${group.name}... Use @username or #hashtag`}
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
                      ? 'bg-teal-500/20 text-white'
                      : 'hover:bg-[#0b1f26] text-slate-200'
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
                onClick={() => setImageUrl('')}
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

          {error && !editing && (
            <p className="text-rose-400 text-sm mb-2">{error}</p>
          )}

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
                  onChange={handlePostImageUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowEmojiPicker((prev) => !prev)}
                className={`p-2 rounded-full transition cursor-pointer ${
                  showEmojiPicker
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'text-teal-400 hover:bg-teal-500/10'
                }`}
                title="Insert emoji"
              >
                <Smile size={20} />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-xs ${
                  content.length > 280
                    ? 'text-rose-500 font-bold'
                    : 'text-slate-500'
                }`}
              >
                {content.length}/280
              </span>
             <button
                type="submit"
                disabled={(!content.trim() && !imageUrl) || posting || content.length > 280}
                className="px-5 py-2 rounded-full bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-bold text-sm transition cursor-pointer"
              >
                {posting ? 'Publishing...' : 'Publish as Group'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="px-4 sm:px-6 py-3.5 border-b border-teal-900/25 bg-[#061216]/70 flex items-center gap-2.5 text-xs text-slate-400">
          <Lock size={14} className="text-teal-400/80 shrink-0" />
          <span>
            Only the group creator (@{group.owner?.username}) can publish posts in this group.
          </span>
        </div>
      )}

      <div className="divide-y divide-teal-900/25">
        {group.posts.length === 0 ? (
          <div className="p-8 text-sm text-slate-400">No posts in this group yet.</div>
        ) : (
          group.posts.map((post: GroupPostItem) => {
            const postAsGroup: PostItem = {
              ...post,
              postedAsGroup: true,
              groupId: group.id,
              group: {
                id: group.id,
                name: group.name,
                slug: group.slug,
                avatarUrl: group.avatarUrl,
              },
              author: {
                ...post.author,
                displayName: group.name,
                username: group.slug || group.name.toLowerCase().replace(/\s+/g, '_'),
                avatarUrl:
                  group.avatarUrl ||
                  `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(group.name)}`,
              },
            };

            return (
              <PostCard
                key={post.id}
                post={postAsGroup}
                onUpdate={(u) =>
                  setGroup({
                    ...group,
                    posts: group.posts.map((p: GroupPostItem) =>
                      p.id === u.id ? { ...p, ...u, author: p.author } : p,
                    ),
                  })
                }
                onDelete={(postId) =>
                  setGroup({
                    ...group,
                    posts: group.posts.filter((p: GroupPostItem) => p.id !== postId),
                  })
                }
              />
            );
          })
        )}
      </div>
    </div>
  );
}