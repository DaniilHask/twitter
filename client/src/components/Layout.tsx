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
  Sparkles,
  ChevronRight,
  Hash,
  SquarePen,
} from "lucide-react";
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

  const activeTag = routeTag
    ? decodeURIComponent(routeTag).replace(/^#/, "").trim().toLowerCase()
    : null;

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    let active = true;
    api
      .get("/groups")
      .then(({ data }) => {
        if (active && Array.isArray(data)) {
          setSuggestedGroups(data);
        }
      })
      .catch(() => {});

    api
      .get("/posts/hashtags/trending?limit=8")
      .then(({ data }) => {
        if (active && Array.isArray(data)) {
          setTrendingTags(data);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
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
          className="kova-shell-enter w-20 md:w-64 shrink-0 border-r border-teal-900/35 bg-[#050f13]/85 backdrop-blur-xl px-2.5 md:px-4 py-5 flex flex-col justify-between sticky top-0 h-screen"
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
                      <span className="hidden md:inline">Notification</span>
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

              <NavLink to="/groups" className={navClass}>
                {({ isActive }) => (
                  <>
                    <div className="flex items-center justify-center md:justify-start gap-3.5 w-full">
                      <Users
                        size={20}
                        className={
                          isActive
                            ? "text-teal-300"
                            : "text-slate-400 group-hover:text-teal-300 transition-colors"
                        }
                      />
                      <span className="hidden md:inline">Groups</span>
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
              className="w-full flex mt-40 items-center justify-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-bold text-sm shadow-[0_8px_24px_-8px_rgba(20,184,166,0.65)] transition-all duration-200 cursor-pointer"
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
              onClick={handleLogout}
              className="flex items-center justify-center md:justify-start gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-400 border border-transparent hover:text-rose-300 hover:bg-rose-950/30 hover:border-rose-500/20 transition-all duration-200 w-full cursor-pointer"
            >
              <LogOut size={19} />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </aside>

        <main
          style={{ animationDelay: "120ms" }}
          className="kova-shell-enter flex-1 min-w-0 flex justify-left border-r border-teal-900/35 bg-[#040c10]/60 min-h-screen"
        >
          <div className="w-full max-w-5xl min-w-0">
            <Outlet />
          </div>
        </main>

        {(trendingTags.length > 0 || suggestedGroups.length > 0) && (
          <aside
            style={{ animationDelay: "180ms" }}
            className="kova-shell-enter hidden xl:block w-76 shrink-0 bg-[#050f13]/65 backdrop-blur-xl px-4 py-5"
          >
            <div className="sticky top-5 space-y-4">
              {trendingTags.length > 0 && (
                <div className="rounded-2xl bg-[#07151a]/85 border border-teal-900/40 p-3.5 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.85)]">
                  <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-teal-900/30">
                    <div className="flex items-center gap-2">
                      <Hash size={14} className="text-sky-400 shrink-0" />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                        Trending Hashtags
                      </h2>
                    </div>
                    {activeTag && (
                      <button
                        type="button"
                        onClick={() => navigate("/")}
                        className="text-[11px] font-medium text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 max-h-[30vh] overflow-y-auto pr-0.5">
                    {trendingTags.map(({ tag, count }) => {
                      const isSelected = activeTag === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleTagClick(tag)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-sky-500/20 border-sky-400/40 text-sky-200"
                              : "border-transparent hover:bg-[#091c22] hover:border-teal-500/20 text-slate-200"
                          }`}
                        >
                          <span className="text-xs font-semibold text-sky-400 truncate">
                            #{tag}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {count} {count === 1 ? "post" : "posts"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {suggestedGroups.length > 0 && (
                <div className="rounded-2xl bg-[#07151a]/85 border border-teal-900/40 p-3.5 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.85)]">
                  <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-teal-900/30">
                    <div className="flex items-center gap-2">
                      <Sparkles size={14} className="text-teal-400 shrink-0" />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                        Recommended Groups
                      </h2>
                    </div>
                    <Link
                      to="/groups"
                      className="text-[11px] font-medium text-teal-400 hover:text-teal-300 transition-colors"
                    >
                      All
                    </Link>
                  </div>

                  <div className="space-y-1 max-h-[38vh] overflow-y-auto pr-0.5">
                    {suggestedGroups.map((group) => (
                      <Link
                        key={group.id}
                        to={`/groups/${group.id}`}
                        className="group flex items-center justify-between gap-2.5 p-2 rounded-xl border border-transparent hover:bg-[#091c22] hover:border-teal-500/20 transition-all duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-9 shrink-0 rounded-xl border border-teal-500/25 bg-[#050e12] flex items-center justify-center overflow-hidden">
                            {group.avatarUrl ? (
                              <img
                                src={group.avatarUrl}
                                alt={group.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-bold text-teal-300 uppercase">
                                {group.name.slice(0, 1)}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 group-hover:text-teal-300 truncate transition-colors">
                              {group.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {typeof group.membersCount === "number"
                                ? `${group.membersCount} members`
                                : `@${group.slug}`}
                            </div>
                          </div>
                        </div>

                        <ChevronRight
                          size={14}
                          className="text-slate-500 group-hover:text-teal-300 group-hover:translate-x-0.5 transition-all shrink-0"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {/* <div className="rounded-2xl bg-[#07151a]/85 border border-teal-900/40 p-3.5 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.85)]">
                Add
              </div> */}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
