import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Mail, Camera, Image as ImageIcon, Users, X } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth"
import { PostCard, type PostItem } from "../components/PostCard";

type ProfilePostItem = PostItem & {
  postedAsGroup?: boolean;
  groupId?: string | null;
  repostedBy?: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  } | null;
};

interface FollowingUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
}

interface ProfileData {
  id: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isOwnProfile: boolean;
  posts: ProfilePostItem[];
}

const isPersonalProfilePost = (post: ProfilePostItem) =>
  Boolean(post.repostedBy) || (!post.postedAsGroup && !post.groupId);

export function ProfilePage() {
  const { username } = useParams();
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [followingModal, setFollowingModal] = useState(false);
  const [followingList, setFollowingList] = useState<FollowingUser[]>([]);

  const loadProfile = useCallback(async (targetUsername?: string) => {
    if (!targetUsername) return;
    const { data } = await api.get<ProfileData>(`/users/${targetUsername}`);
    setProfile({
      ...data,
      posts: Array.isArray(data.posts)
        ? data.posts.filter(isPersonalProfilePost)
        : [],
    });
    setDisplayName(data.displayName);
    setBio(data.bio || "");
    setAvatarUrl(data.avatarUrl || "");
    setBannerUrl(data.bannerUrl || "");
  }, []);

  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    void api.get<ProfileData>(`/users/${username}`).then(({ data }) => {
      if (cancelled) return;
      setProfile({
        ...data,
        posts: Array.isArray(data.posts)
          ? data.posts.filter(isPersonalProfilePost)
          : [],
      });
      setDisplayName(data.displayName);
      setBio(data.bio || "");
      setAvatarUrl(data.avatarUrl || "");
      setBannerUrl(data.bannerUrl || "");
    });

    return () => {
      cancelled = true;
    };
  }, [username]);

  const toggleFollow = async () => {
    if (!profile) return;
    if (profile.isFollowing) {
      await api.delete(`/users/${profile.id}/follow`);
      setProfile({
        ...profile,
        isFollowing: false,
        followersCount: profile.followersCount - 1,
      });
    } else {
      await api.post(`/users/${profile.id}/follow`);
      setProfile({
        ...profile,
        isFollowing: true,
        followersCount: profile.followersCount + 1,
      });
    }
  };

  const uploadFile = async (
    e: ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("image", file);
    const { data } = await api.post<{ url: string }>("/upload", fd);
    setter(data.url);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    await api.patch("/users/me", {
      displayName,
      bio,
      avatarUrl: avatarUrl || null,
      bannerUrl: bannerUrl || null,
    });
    setEditing(false);
    await refreshUser();
    await loadProfile(username);
  };

  const openFollowingModal = async () => {
    if (!profile) return;
    const { data } = await api.get<
      FollowingUser[] | { items?: FollowingUser[] }
    >(`/users/${profile.id}/following`);
    setFollowingList(Array.isArray(data) ? data : (data?.items ?? []));
    setFollowingModal(true);
  };

  useEffect(() => {
    if (!followingModal) return;

    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFollowingModal(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [followingModal]);

  if (!profile) {
    return (
      <div className="p-8 flex items-center gap-3 text-sm text-slate-400">
        <span className="h-2 w-2 rounded-full bg-teal-400 animate-pulse" />
        <span>Loading profile...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-100">
      <style>{`
        @keyframes kovaProfileFadeUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes kovaBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes kovaDialogIn {
          from { opacity: 0; transform: translateY(8px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .kova-profile-enter {
          opacity: 0;
          animation: kovaProfileFadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .kova-modal-backdrop {
          animation: kovaBackdropIn 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .kova-modal-dialog {
          animation: kovaDialogIn 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .kova-profile-enter, .kova-modal-backdrop, .kova-modal-dialog {
            opacity: 1 !important;
            transform: none !important;
            animation: none !important;
          }
        }
      `}</style>

      <div className="kova-profile-enter h-44 bg-gradient-to-r from-[#071e26] via-[#06151b] to-[#08242c] relative border-b border-teal-900/35 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-teal-500/12 blur-2xl"
        />
        {profile.bannerUrl && (
          <img
            src={profile.bannerUrl}
            alt="Banner"
            className="w-full h-full object-cover"
          />
        )}
      </div>

      <div
        style={{ animationDelay: "90ms" }}
        className="kova-profile-enter px-4 sm:px-6 pb-5 border-b border-teal-900/35 bg-[#050f13]/65"
      >
        <div className="flex justify-between items-end -mt-14 mb-3.5 gap-3">
          <div className="flex items-end gap-4 min-w-0">
            <img
              src={
                profile.avatarUrl ||
                `https://api.dicebear.com/9.x/identicon/svg?seed=${profile.username}`
              }
              alt={profile.displayName}
              className="w-28 h-28 shrink-0 rounded-full border-4 border-[#050f13] ring-1 ring-teal-400/30 object-cover bg-[#08171c] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)]"
            />
            <div className="min-w-0 pb-2">
              <h1 className="text-xl font-bold tracking-tight text-white truncate">
                {profile.displayName}
              </h1>
              <p className="text-teal-400/75 text-sm font-medium truncate">
                @{profile.username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-14 shrink-0">
            {profile.isOwnProfile ? (
              <button
                onClick={() => setEditing(!editing)}
                className="px-4 py-2 rounded-xl bg-[#08171c] border border-teal-500/25 hover:border-teal-400/50 hover:bg-[#0b1f26] font-semibold text-sm text-teal-100 transition-colors duration-200 cursor-pointer"
              >
                {editing ? "Cancel" : "Edit Profile"}
              </button>
            ) : (
              <>
                <button
                  onClick={() => navigate(`/messages?user=${profile.id}`)}
                  className="p-2.5 rounded-xl bg-[#08171c] border border-teal-500/25 hover:border-teal-400/50 hover:bg-[#0b1f26] text-teal-200 transition-colors duration-200 cursor-pointer"
                  title="Write a message"
                >
                  <Mail size={18} />
                </button>
                <button
                  onClick={toggleFollow}
                  className={`px-5 py-2 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer ${
                    profile.isFollowing
                      ? "bg-[#08171c] border border-teal-500/25 text-slate-200 hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-200"
                      : "bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 shadow-[0_8px_20px_-8px_rgba(20,184,166,0.5)]"
                  }`}
                >
                  {profile.isFollowing ? "You are following" : "Follow"}
                </button>
              </>
            )}
          </div>
        </div>

        {profile.bio && (
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed max-w-2xl">
            {profile.bio}
          </p>
        )}

        <div className="flex gap-5 mt-4 pt-3 border-t border-teal-900/25 text-sm">
          <button
            onClick={openFollowingModal}
            className="group flex items-center gap-1.5 hover:text-teal-300 transition-colors cursor-pointer"
          >
            <strong className="text-slate-100 group-hover:text-teal-300 transition-colors">
              {profile.followingCount}
            </strong>
            <span className="text-slate-400">following</span>
          </button>
          <div className="flex items-center gap-1.5">
            <strong className="text-slate-100">{profile.followersCount}</strong>
            <span className="text-slate-400">followers</span>
          </div>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSaveProfile}
          className="kova-profile-enter p-4 sm:p-6 border-b border-teal-900/35 bg-[#07151a]/90 space-y-3.5"
        >
          <input
            type="text"
            placeholder="Display name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none transition-colors"
          />
          <div className="space-y-1">
            <textarea
              placeholder="Bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              maxLength={500}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none resize-none transition-colors"
            />
            <div className="text-right text-[11px] text-slate-500 tabular-nums">
              {bio.length}/500
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-medium">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#050e12] border border-teal-500/20 text-teal-300 hover:border-teal-400/50 cursor-pointer transition-colors">
              <Camera size={14} />
              <span>Upload avatar</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => uploadFile(e, setAvatarUrl)}
                className="hidden"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#050e12] border border-teal-500/20 text-teal-300 hover:border-teal-400/50 cursor-pointer transition-colors">
              <ImageIcon size={14} />
              <span>Upload banner</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => uploadFile(e, setBannerUrl)}
                className="hidden"
              />
            </label>
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 font-semibold text-sm text-slate-950 transition-colors cursor-pointer"
          >
            Save
          </button>
        </form>
      )}

      <div
        style={{ animationDelay: "180ms" }}
        className="kova-profile-enter divide-y divide-teal-900/25"
      >
        {(profile.posts || [])
          .filter(isPersonalProfilePost)
          .map((post: ProfilePostItem) => (
            <PostCard
              key={post.id}
              post={post}
              onUpdate={(u) =>
                setProfile({
                  ...profile,
                  posts: profile.posts
                    .map((p: ProfilePostItem) =>
                      p.id === u.id ? { ...p, ...u } : p,
                    )
                    .filter(isPersonalProfilePost),
                })
              }
              onDelete={(id) =>
                setProfile({
                  ...profile,
                  posts: profile.posts.filter(
                    (p: ProfilePostItem) => p.id !== id,
                  ),
                })
              }
            />
          ))}
      </div>

      {followingModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="kova-modal-backdrop fixed inset-0 z-[100] flex min-h-dvh w-screen items-center justify-center overflow-hidden bg-[#020608]/80 p-4 backdrop-blur-md"
            onClick={() => setFollowingModal(false)}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-500/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/3 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl"
            />

            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="kova-modal-dialog relative z-10 w-full max-w-md rounded-2xl border border-teal-900/50 bg-gradient-to-b from-[#07151b] to-[#050f13] p-5 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.95)]"
            >
              <div className="flex items-center justify-between border-b border-teal-900/35 pb-3.5 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-400/30 bg-teal-500/15 text-teal-300">
                    <Users size={16} />
                  </div>
                  <div>
                    <h2 className="font-bold text-base text-white leading-tight">
                      Following
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      {followingList.length}{" "}
                      {followingList.length === 1 ? "account" : "accounts"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setFollowingModal(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {followingList.length === 0 ? (
                  <p className="text-slate-400 text-sm py-6 text-center">
                    No one to show
                  </p>
                ) : (
                  followingList.map((u) => (
                    <Link
                      key={u.id}
                      to={`/profile/${u.username}`}
                      onClick={() => setFollowingModal(false)}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-transparent hover:border-teal-500/25 hover:bg-[#0b1f26] transition-colors"
                    >
                      <img
                        src={
                          u.avatarUrl ||
                          `https://api.dicebear.com/9.x/identicon/svg?seed=${u.username}`
                        }
                        alt={u.displayName}
                        className="w-10 h-10 rounded-full ring-1 ring-teal-500/25 object-cover bg-[#050e12] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-100 truncate">
                          {u.displayName}
                        </div>
                        <div className="text-xs text-teal-400/75 truncate">
                          @{u.username}
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}