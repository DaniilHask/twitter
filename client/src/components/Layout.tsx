import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Home,
  Heart,
  Mail,
  Search,
  LogOut,
  Bell,
  Users,
  Hash,
  SquarePen,
} from "lucide-react";
import { ConfirmModal } from "./ConfirmModal";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";

interface SuggestedGroup {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  avatarUrl?: string | null;
  membersCount?: number;
}

interface TrendingHashtag {
  tag: string;
  count: number;
}

export function Layout() {
  const { user, logout, unreadNotifications } = useAuth();
  const navigate = useNavigate();
  const { tag: routeTag } = useParams<{ tag?: string }>();
  const [avatarError, setAvatarError] = useState(false);
  const [suggestedGroups, setSuggestedGroups] = useState<SuggestedGroup[]>([]);
  const [trendingTags, setTrendingTags] = useState<TrendingHashtag[]>([]);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const activeTag = routeTag
    ? decodeURIComponent(routeTag).replace(/^#/, "").trim().toLowerCase()
    : null;

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    let active = true;

    api
      .get("/groups?page=1&limit=5")
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : (data?.items ?? data?.data);
        if (active && Array.isArray(list)) {
          setSuggestedGroups(list);
        }
      })
      .catch(() => {});

    const extractTags = (raw: unknown): TrendingHashtag[] => {
      if (!Array.isArray(raw)) return [];
      return raw
        .map((item: any) => {
          if (typeof item === "string") {
            const clean = item.replace(/^#/, "").trim();
            return clean ? { tag: clean, count: 1 } : null;
          }
          const tag = String(item?.tag ?? item?.name ?? item?.hashtag ?? "")
            .replace(/^#/, "")
            .trim();
          const count = Number(item?.count ?? item?.postsCount ?? 0);
          return tag
            ? { tag, count: Number.isFinite(count) ? count : 0 }
            : null;
        })
        .filter((x): x is TrendingHashtag => Boolean(x));
    };

    const loadTrending = async () => {
      try {
        const { data } = await api.get("/posts?page=1&limit=30");
        const posts = Array.isArray(data)
          ? data
          : (data?.items ?? data?.data ?? []);
        const counts = new Map<string, number>();
        for (const post of posts) {
          const text = String(post?.content ?? "");
          const matches = text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
          for (const rawTag of matches) {
            const key = rawTag.slice(1).toLowerCase();
            if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
        const fallback = Array.from(counts.entries())
          .map(([tag, count]) => ({ tag, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8);
        if (active) {
          setTrendingTags(fallback);
        }
      } catch {}
    };

    loadTrending();

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      navigate("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleTagClick = (tag: string) => {
    const normalized = tag.replace(/^#/, "").trim().toLowerCase();
    if (!normalized) return;
    if (activeTag === normalized) {
      navigate("/");
      return;
    }
    navigate(`/hashtag/${encodeURIComponent(normalized)}`);
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[15px] font-medium transition-all duration-200 ${
      isActive
        ? "bg-gradient-to-r from-teal-500/18 to-cyan-500/10 text-teal-200 border border-teal-400/25 shadow-[0_6px_20px_-8px_rgba(20,184,166,0.45)]"
        : "text-slate-400 border border-transparent hover:text-slate-100 hover:bg-[#08171c] hover:border-teal-500/15"
    }`;

  const renderTrendingCard = (compact = false) => {
    if (trendingTags.length === 0) return null;
    const maxCount = Math.max(...trendingTags.map((t) => t.count), 1);

    return (
      <section className="relative overflow-hidden rounded-2xl border border-teal-900/40 bg-gradient-to-b from-[#08171d]/95 to-[#050f13]/95 p-4 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.9)]">
        <div className="pointer-events-none absolute -top-12 right-4 h-24 w-24 rounded-full bg-teal-500/10 blur-2xl" />

        <div className="mb-3 flex items-center justify-between border-b border-teal-900/35 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-teal-400/30 bg-teal-500/15 text-teal-300 shadow-[0_0_12px_-4px_rgba(45,212,191,0.5)]">
              <Hash size={14} />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-100">
                Trending Topics
              </h2>
              <p className="text-[10px] text-slate-500">Most discussed now</p>
            </div>
          </div>

          {activeTag && (
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-lg border border-teal-500/25 bg-teal-500/10 px-2 py-1 text-[11px] font-medium text-teal-300 transition hover:border-teal-400/50 hover:bg-teal-500/20 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div
          className={`space-y-1.5 overflow-y-auto pr-0.5 ${
            compact ? "max-h-52" : "max-h-[240px]"
          }`}
        >
          {trendingTags.map(({ tag, count }, index) => {
            const normalizedTag = tag.replace(/^#/, "").trim().toLowerCase();
            const isSelected = activeTag === normalizedTag;
            const isTop3 = index < 3;
            const popularityPercent = Math.max(
              12,
              Math.round((count / maxCount) * 100),
            );

            return (
              <button
                key={tag}
                type="button"
                onClick={() => handleTagClick(tag)}
                className={`group relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? "border-teal-400/45 bg-gradient-to-r from-teal-500/20 to-cyan-500/10 shadow-[0_0_18px_-8px_rgba(45,212,191,0.6)]"
                    : "border-transparent bg-[#061217]/70 hover:border-teal-800/60 hover:bg-[#0a1c22]"
                }`}
              >
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold tabular-nums transition-colors ${
                        isSelected
                          ? "bg-teal-400 text-slate-950"
                          : isTop3
                            ? "border border-teal-500/30 bg-teal-500/15 text-teal-300"
                            : "bg-slate-800/80 text-slate-500 group-hover:text-slate-300"
                      }`}
                    >
                      {index + 1}
                    </span>

                    <span
                      className={`truncate text-sm font-bold transition-colors ${
                        isSelected
                          ? "text-white"
                          : "text-slate-200 group-hover:text-teal-300"
                      }`}
                    >
                      <span className="text-teal-400/80">#</span>
                      {normalizedTag}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium tabular-nums transition-colors ${
                      isSelected
                        ? "bg-teal-400/20 text-teal-200"
                        : "bg-[#050e12]/90 text-slate-400 group-hover:text-slate-300"
                    }`}
                  >
                    {count.toLocaleString()} {count === 1 ? "post" : "posts"}
                  </span>
                </div>

                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/70">
                  <div
                    style={{ width: `${popularityPercent}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      isSelected
                        ? "bg-gradient-to-r from-teal-300 to-cyan-300"
                        : isTop3
                          ? "bg-gradient-to-r from-teal-500/80 to-cyan-500/60 group-hover:from-teal-400 group-hover:to-cyan-400"
                          : "bg-slate-600/60 group-hover:bg-teal-500/50"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  const renderGroupsCard = (compact = false) => {
    if (suggestedGroups.length === 0) return null;

    return (
      <section className="relative min-w-0 overflow-hidden rounded-2xl border border-teal-900/40 bg-gradient-to-b from-[#07161b]/95 to-[#040d11]/95 p-4 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.9)]">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h2 className="truncate text-base font-bold tracking-tight text-slate-100">
            Groups to join
          </h2>
          <Link
            to="/explore"
            className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-xs font-medium text-teal-400 transition hover:text-teal-300"
          >
            <span>See all</span>
          </Link>
        </div>

        <div
          className={`space-y-3 overflow-y-auto pr-0.5 ${
            compact ? "max-h-60" : "max-h-[42vh]"
          }`}
        >
          {suggestedGroups.map((group) => (
            <div
              key={group.id}
              className="flex min-w-0 items-center justify-between gap-3"
            >
              <Link
                to={`/groups/${group.id}`}
                className="group flex min-w-0 flex-1 items-center gap-3"
              >
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-teal-500/30 bg-[#08171c] transition group-hover:border-teal-400/60">
                  {group.avatarUrl ? (
                    <img
                      src={group.avatarUrl}
                      alt={group.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-500/20 to-cyan-500/10 text-sm font-bold uppercase text-teal-300">
                      {group.name.slice(0, 1)}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-sm font-bold leading-snug text-slate-100 transition group-hover:text-teal-300">
                      {group.name}
                    </span>
                    <span
                      title={group.id}
                      className="shrink-0 font-mono text-[10px] text-teal-400/70"
                    ></span>
                  </div>

                  <div className="truncate text-xs leading-tight text-slate-400">
                    @{group.slug}
                    {typeof group.membersCount === "number" && (
                      <span className="text-slate-500">
                        {" "}
                        · {group.membersCount}
                      </span>
                    )}
                  </div>
                </div>
              </Link>

              <Link
                to={`/groups/${group.id}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-teal-400/50 bg-teal-500/10 px-3.5 py-1.5 text-xs font-semibold text-teal-200 transition hover:border-teal-300 hover:bg-teal-500/20"
              >
                Open
              </Link>
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="relative min-h-screen bg-[#040b0e] text-slate-100 selection:bg-teal-500/30 selection:text-teal-100">
      <style>{`
        @keyframes kovaLayoutFade {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .kova-shell-enter {
          opacity: 0;
          animation: kovaLayoutFade 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .kova-shell-enter {
            opacity: 1 !important;
            transform: none !important;
            animation: none !important;
          }
        }
      `}</style>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 h-96 w-96 rounded-full bg-teal-500/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-1/4 h-[26rem] w-[26rem] rounded-full bg-cyan-600/8 blur-3xl"
      />

      <div className="relative flex w-full min-h-screen min-w-0">
        <aside
          style={{ animationDelay: "40ms" }}
          className="kova-shell-enter w-16 sm:w-20 md:w-64 shrink-0 border-r border-teal-900/35 bg-[#050f13]/85 backdrop-blur-xl px-2 md:px-4 py-5 flex flex-col justify-between sticky top-0 h-screen"
        >
          <div className="space-y-6">
            <Link
              to="/"
              className="flex items-center justify-center md:justify-start gap-3 px-2 py-1.5 rounded-xl group"
            >
              <div className="h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br from-teal-400/15 to-cyan-500/10 border border-teal-400/30 flex items-center justify-center overflow-hidden shadow-[0_0_20px_-6px_rgba(45,212,191,0.35)] group-hover:border-teal-300/50 transition-colors duration-200">
                <img
                  src="/icon.png"
                  alt="KoVa logo"
                  className="h-7 w-7 object-contain"
                />
              </div>
              <div className="hidden md:block">
                <div className="text-lg font-bold tracking-wide text-slate-100 leading-none">
                  KoVa
                </div>
                <div className="text-[10px] uppercase tracking-widest text-teal-400/80 mt-1">
                  Social Network
                </div>
              </div>
            </Link>

            <nav className="space-y-1.5">
              <NavLink to="/" end className={navClass}>
                {({ isActive }) => (
                  <>
                    <div className="flex items-center justify-center md:justify-start gap-3.5 w-full">
                      <Home
                        size={20}
                        className={
                          isActive
                            ? "text-teal-300"
                            : "text-slate-400 group-hover:text-teal-300 transition-colors"
                        }
                      />
                      <span className="hidden md:inline">Home</span>
                    </div>
                    {isActive && (
                      <span className="hidden md:block h-1.5 w-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]" />
                    )}
                  </>
                )}
              </NavLink>

              <NavLink to="/explore" className={navClass}>
                {({ isActive }) => (
                  <>
                    <div className="flex items-center justify-center md:justify-start gap-3.5 w-full">
                      <Search
                        size={20}
                        className={
                          isActive
                            ? "text-teal-300"
                            : "text-slate-400 group-hover:text-teal-300 transition-colors"
                        }
                      />
                      <span className="hidden md:inline">Search</span>
                    </div>
                    {isActive && (
                      <span className="hidden md:block h-1.5 w-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]" />
                    )}
                  </>
                )}
              </NavLink>

              <NavLink to="/liked" className={navClass}>
                {({ isActive }) => (
                  <>
                    <div className="flex items-center justify-center md:justify-start gap-3.5 w-full">
                      <Heart
                        size={20}
                        className={
                          isActive
                            ? "text-teal-300"
                            : "text-slate-400 group-hover:text-teal-300 transition-colors"
                        }
                      />
                      <span className="hidden md:inline">Favorites</span>
                    </div>
                    {isActive && (
                      <span className="hidden md:block h-1.5 w-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]" />
                    )}
                  </>
                )}
              </NavLink>

              <NavLink to="/notifications" className={navClass}>
                {({ isActive }) => (
                  <>
                    <div className="flex items-center justify-center md:justify-start gap-3.5 w-full">
                      <div className="relative">
                        <Bell
                          size={20}
                          className={
                            isActive
                              ? "text-teal-300"
                              : "text-slate-400 group-hover:text-teal-300 transition-colors"
                          }
                        />
                        {unreadNotifications > 0 && (
                          <span className="md:hidden absolute -top-1.5 -right-1.5 bg-teal-400 text-slate-950 text-[10px] font-bold px-1.5 rounded-full">
                            {unreadNotifications}
                          </span>
                        )}
                      </div>
                      <span className="hidden md:inline">Notifications</span>
                    </div>
                    {unreadNotifications > 0 ? (
                      <span className="hidden md:inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-teal-400/20 border border-teal-400/40 text-teal-200 text-[11px] font-bold">
                        {unreadNotifications}
                      </span>
                    ) : (
                      isActive && (
                        <span className="hidden md:block h-1.5 w-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]" />
                      )
                    )}
                  </>
                )}
              </NavLink>

              <NavLink to="/messages" className={navClass}>
                {({ isActive }) => (
                  <>
                    <div className="flex items-center justify-center md:justify-start gap-3.5 w-full">
                      <Mail
                        size={20}
                        className={
                          isActive
                            ? "text-teal-300"
                            : "text-slate-400 group-hover:text-teal-300 transition-colors"
                        }
                      />
                      <span className="hidden md:inline">Messages</span>
                    </div>
                    {isActive && (
                      <span className="hidden md:block h-1.5 w-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]" />
                    )}
                  </>
                )}
              </NavLink>
            </nav>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="w-full flex mt-6 items-center justify-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-bold text-sm shadow-[0_8px_24px_-8px_rgba(20,184,166,0.65)] transition-all duration-200 cursor-pointer"
            >
              <SquarePen size={18} className="shrink-0" />
              <span className="hidden md:inline">Create post</span>
            </button>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-teal-900/30">
            {user && (
              <Link
                to={`/profile/${user.username}`}
                className="hidden md:flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#07161b]/80 border border-teal-500/15 hover:border-teal-400/35 transition-colors duration-200"
              >
                {user.avatarUrl && !avatarError ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName || user.username}
                    onError={() => setAvatarError(true)}
                    className="h-8 w-8 shrink-0 rounded-lg object-cover border border-teal-400/30 bg-[#050e12]"
                  />
                ) : (
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-xs font-bold text-teal-300 uppercase">
                    {(user.displayName || user.username || "U").slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {user.displayName || user.username}
                  </div>
                  <div className="text-[11px] text-teal-400/75 truncate">
                    @{user.username}
                  </div>
                </div>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="flex items-center justify-center md:justify-start gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-400 border border-transparent hover:text-rose-300 hover:bg-rose-950/30 hover:border-rose-500/20 transition-all duration-200 w-full cursor-pointer"
            >
              <LogOut size={19} />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </aside>

        <main
          style={{ animationDelay: "120ms" }}
          className="kova-shell-enter flex-1 min-w-0 border-r border-teal-900/35 bg-[#040c10]/60 min-h-screen"
        >
          <div className="w-full max-w-5xl min-w-0">
            <Outlet />

            {(trendingTags.length > 0 || suggestedGroups.length > 0) && (
              <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-4 px-3.5 sm:px-6 pt-5 pb-8 border-t border-teal-900/35 bg-[#050f13]/75">
                {renderTrendingCard(true)}
                {renderGroupsCard(true)}
              </div>
            )}
          </div>
        </main>

        {(trendingTags.length > 0 || suggestedGroups.length > 0) && (
          <aside
            style={{ animationDelay: "180ms" }}
            className="kova-shell-enter hidden xl:block w-[304px] shrink-0 bg-[#050f13]/65 backdrop-blur-xl px-4 py-5"
          >
            <div className="sticky top-5 space-y-4">
              {renderTrendingCard(false)}
              {renderGroupsCard(false)}
            </div>
          </aside>
        )}
        <ConfirmModal
          isOpen={logoutModalOpen}
          title="Log out of KoVa?"
          message="You will need to sign in again to access your feed, messages, and notifications."
          confirmLabel="Logout"
          loadingLabel="Logging out..."
          cancelLabel="Cancel"
          loading={loggingOut}
          variant="danger"
          onConfirm={handleLogout}
          onClose={() => {
            if (!loggingOut) setLogoutModalOpen(false);
          }}
        />
      </div>
    </div>
  );
}
