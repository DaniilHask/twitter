import { useEffect, useState, type FormEvent, type ChangeEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PostCard, type PostItem } from '../components/PostCard';

export function ProfilePage() {
  const { username } = useParams();
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [followingModal, setFollowingModal] = useState(false);
  const [followingList, setFollowingList] = useState<any[]>([]);

  const loadProfile = async () => {
    if (!username) return;
    const { data } = await api.get(`/users/${username}`);
    setProfile(data);
    setDisplayName(data.displayName);
    setBio(data.bio || '');
    setAvatarUrl(data.avatarUrl || '');
    setBannerUrl(data.bannerUrl || '');
  };

  useEffect(() => {
    loadProfile();
  }, [username]);

  const toggleFollow = async () => {
    if (!profile) return;
    if (profile.isFollowing) {
      await api.delete(`/users/${profile.id}/follow`);
      setProfile({ ...profile, isFollowing: false, followersCount: profile.followersCount - 1 });
    } else {
      await api.post(`/users/${profile.id}/follow`);
      setProfile({ ...profile, isFollowing: true, followersCount: profile.followersCount + 1 });
    }
  };

  const uploadFile = async (e: ChangeEvent<HTMLInputElement>, setter: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    const { data } = await api.post('/upload', fd);
    setter(data.url);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    await api.patch('/users/me', {
      displayName,
      bio,
      avatarUrl: avatarUrl || null,
      bannerUrl: bannerUrl || null,
    });
    setEditing(false);
    await refreshUser();
    await loadProfile();
  };

  const openFollowingModal = async () => {
    const { data } = await api.get(`/users/${profile.id}/following`);
    setFollowingList(data);
    setFollowingModal(true);
  };

  if (!profile) return <div className="p-8 text-zinc-500">Loading profile...</div>;

  return (
    <div>
      <div className="h-44 bg-zinc-900 relative">
        {profile.bannerUrl && (
          <img src={profile.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
        )}
      </div>

      <div className="px-4 pb-4 border-b border-zinc-800">
        <div className="flex justify-between items-end -mt-14 mb-3">
          <img
            src={profile.avatarUrl || `https://api.dicebear.com/9.x/identicon/svg?seed=${profile.username}`}
            alt={profile.displayName}
            className="w-28 h-28 rounded-full border-4 border-black object-cover bg-zinc-800"
          />

          <div className="flex gap-2">
            {profile.isOwnProfile ? (
              <button
                onClick={() => setEditing(!editing)}
                className="px-4 py-2 rounded-full border border-zinc-700 font-bold text-sm hover:bg-zinc-900 transition"
              >
                {editing ? 'Cancel' : 'Edit Profile'}
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate(`/messages?user=${profile.id}`)}
                  className="p-2.5 rounded-full border border-zinc-700 hover:bg-zinc-900 transition"
                  title="Write a message"
                >
                  <Mail size={18} />
                </button>
                <button
                  onClick={toggleFollow}
                  className={`px-5 py-2 rounded-full font-bold text-sm transition ${
                    profile.isFollowing
                      ? 'border border-zinc-700 hover:border-red-600 hover:text-red-500'
                      : 'bg-white text-black hover:bg-zinc-200'
                  }`}
                >
                  {profile.isFollowing ? 'You are following' : 'Follow'}
                </button>
              </>
            )}
          </div>
        </div>

        <h1 className="text-xl font-bold">{profile.displayName}</h1>
        <p className="text-zinc-500 text-sm">@{profile.username}</p>
        {profile.bio && <p className="mt-2 text-sm">{profile.bio}</p>}

        <div className="flex gap-4 mt-3 text-sm">
          <button onClick={openFollowingModal} className="hover:underline">
            <strong className="text-white">{profile.followingCount}</strong>{' '}
            <span className="text-zinc-500">following</span>
          </button>
          <div>
            <strong className="text-white">{profile.followersCount}</strong>{' '}
            <span className="text-zinc-500">followers</span>
          </div>
        </div>
      </div>

      {editing && (
        <form onSubmit={handleSaveProfile} className="p-4 border-b border-zinc-800 bg-zinc-950 space-y-3">
          <input
            type="text"
            placeholder="Display name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-black border border-zinc-800"
          />
          <textarea
            placeholder="About me"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-black border border-zinc-800"
          />
          <div className="flex gap-4 text-sm">
            <label className="cursor-pointer text-sky-500 hover:underline">
              Upload avatar
              <input type="file" accept="image/*" onChange={(e) => uploadFile(e, setAvatarUrl)} className="hidden" />
            </label>
            <label className="cursor-pointer text-sky-500 hover:underline">
              Upload banner
              <input type="file" accept="image/*" onChange={(e) => uploadFile(e, setBannerUrl)} className="hidden" />
            </label>
          </div>
          <button type="submit" className="px-5 py-2 rounded-full bg-sky-500 font-bold text-sm">
            Save
          </button>
        </form>
      )}

      {profile.posts.map((post: PostItem) => (
        <PostCard
          key={post.id}
          post={post}
          onUpdate={(u) =>
            setProfile({
              ...profile,
              posts: profile.posts.map((p: PostItem) => (p.id === u.id ? u : p)),
            })
          }
          onDelete={(id) =>
            setProfile({
              ...profile,
              posts: profile.posts.filter((p: PostItem) => p.id !== id),
            })
          }
        />
      ))}

      {followingModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-bold text-lg">Following</h2>
              <button onClick={() => setFollowingModal(false)} className="text-zinc-400 hover:text-white">
                ✕
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {followingList.length === 0 && <p className="text-zinc-500 text-sm">No one to show</p>}
              {followingList.map((u) => (
                <Link
                  key={u.id}
                  to={`/profile/${u.username}`}
                  onClick={() => setFollowingModal(false)}
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-900"
                >
                  <img
                    src={u.avatarUrl || `https://api.dicebear.com/9.x/identicon/svg?seed=${u.username}`}
                    alt={u.displayName}
                    className="w-10 h-10 rounded-full"
                  />
                  <div>
                    <div className="font-bold text-sm">{u.displayName}</div>
                    <div className="text-xs text-zinc-500">@{u.username}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}