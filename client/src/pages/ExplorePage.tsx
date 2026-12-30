import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Loader2,
  Users,
  Plus,
  Crown,
  ArrowUpRight,
  FileText,
  UserRound,
} from "lucide-react";
import { api } from "../api/client";
import { PostCard, type PostItem } from "../components/PostCard";
import {
  useInfiniteScroll,
  type PaginatedResponse,
} from "../hooks/useInfiniteScroll";

interface UserSearchItem {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
}

interface GroupItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  avatarUrl: string | null;
  membersCount: number;
  isMember: boolean;
  isOwner: boolean;
  owner: {
    username: string;
    displayName: string;
  } | null;
}

const PAGE_LIMIT = 10;

export function ExplorePage() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [tab, setTab] = useState<"posts" | "users" | "groups">("posts");

  const [creatingGroupOpen, setCreatingGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [submittingGroup, setSubmittingGroup] = useState(false);
  const [groupError, setGroupError] = useState("");
  const [groupsTotal, setGroupsTotal] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const fetchPostsPage = useCallback(
    async (pageNum: number) => {
      const { data } = await api.get<PaginatedResponse<PostItem> | PostItem[]>(
        `/posts?search=${encodeURIComponent(debouncedQuery)}&page=${pageNum}&limit=${PAGE_LIMIT}`,
      );
      return data;
    },
    [debouncedQuery],
  );

  const fetchUsersPage = useCallback(
    async (pageNum: number) => {
      const { data } = await api.get<
        PaginatedResponse<UserSearchItem> | UserSearchItem[]
      >(
        `/users?search=${encodeURIComponent(debouncedQuery)}&page=${pageNum}&limit=${PAGE_LIMIT}`,
      );
      return data;
    },
    [debouncedQuery],
  );

  const fetchGroupsPage = useCallback(
    async (pageNum: number) => {
      const params = new URLSearchParams({
        page: String(pageNum),
        limit: String(PAGE_LIMIT),
      });
      if (debouncedQuery) {
        params.set("search", debouncedQuery);
      }

      const { data } = await api.get<
        PaginatedResponse<GroupItem> | GroupItem[]
      >(`/groups?${params.toString()}`);

      if (Array.isArray(data)) {
        if (pageNum === 1) setGroupsTotal(data.length);
        return data;
      }

      const items = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.data)
          ? data.data
          : [];

      if (typeof data?.meta?.total === "number") {
        setGroupsTotal(data.meta.total);
      } else if (pageNum === 1) {
        setGroupsTotal(items.length);
      }

      return data;
    },
    [debouncedQuery],
  );

  const {
    items: posts,
    setItems: setPosts,
    hasMore: hasMorePosts,
    loading: loadingPosts,
    loadingMore: loadingMorePosts,
    loadMore: loadMorePosts,
  } = useInfiniteScroll<PostItem>({
    fetchPage: fetchPostsPage,
    deps: [debouncedQuery, tab],
    limit: PAGE_LIMIT,
    enabled: tab === "posts",
    autoLoad: false,
  });

  const {
    items: users,
    hasMore: hasMoreUsers,
    loading: loadingUsers,
    loadingMore: loadingMoreUsers,
    loadMore: loadMoreUsers,
  } = useInfiniteScroll<UserSearchItem>({
    fetchPage: fetchUsersPage,
    deps: [debouncedQuery, tab],
    limit: PAGE_LIMIT,
    enabled: tab === "users",
    autoLoad: false,
  });

  const {
    items: groups,
    setItems: setGroups,
    hasMore: hasMoreGroups,
    loading: loadingGroups,
    loadingMore: loadingMoreGroups,
    reset: resetGroups,
    loadMore: loadMoreGroups,
  } = useInfiniteScroll<GroupItem>({
    fetchPage: fetchGroupsPage,
    deps: [debouncedQuery, tab],
    limit: PAGE_LIMIT,
    enabled: tab === "groups",
    autoLoad: false,
  });

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || submittingGroup) return;
    setSubmittingGroup(true);
    setGroupError("");
    try {
      await api.post("/groups", {
        name: groupName.trim(),
        description: groupDescription.trim() || undefined,
      });
      setGroupName("");
      setGroupDescription("");
      setCreatingGroupOpen(false);
      resetGroups();
    } catch (err: unknown) {
      const apiMessage =
        typeof err === "object" && err !== null
          ? (err as { response?: { data?: { message?: unknown } } }).response
              ?.data?.message
          : undefined;
      setGroupError(
        typeof apiMessage === "string" ? apiMessage : "Failed to create group",
      );
    } finally {
      setSubmittingGroup(false);
    }
  };

  const handleToggleMembership = async (group: GroupItem) => {
    const nextIsMember = !group.isMember;

    setGroups((prev) =>
      prev.map((item) =>
        item.id === group.id
          ? {
              ...item,
              isMember: nextIsMember,
              membersCount: item.membersCount + (nextIsMember ? 1 : -1),
            }
          : item,
      ),
    );

    try {
      if (group.isMember) {
        await api.delete(`/groups/${group.id}/leave`);
      } else {
        await api.post(`/groups/${group.id}/join`);
      }
    } catch {
      setGroups((prev) =>
        prev.map((item) =>
          item.id === group.id
            ? {
                ...item,
                isMember: group.isMember,
                membersCount: group.membersCount,
              }
            : item,
        ),
      );
    }
  };

  const isLoading =
    tab === "posts"
      ? loadingPosts
      : tab === "users"
        ? loadingUsers
        : loadingGroups;
  const hasMore =
    tab === "posts"
      ? hasMorePosts
      : tab === "users"
        ? hasMoreUsers
        : hasMoreGroups;
  const isLoadingMore =
    tab === "posts"
      ? loadingMorePosts
      : tab === "users"
        ? loadingMoreUsers
        : loadingMoreGroups;
  const handleLoadMore =
    tab === "posts"
      ? loadMorePosts
      : tab === "users"
        ? loadMoreUsers
        : loadMoreGroups;

  const placeholderText =
    tab === "posts"
      ? "Search posts..."
      : tab === "users"
        ? "Search users..."
        : "Search groups...";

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
            placeholder={placeholderText}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#07151a] border border-teal-900/40 text-slate-100 placeholder-slate-500 focus:border-teal-400/50 focus:ring-1 focus:ring-teal-400/20 outline-none transition"
          />
        </div>

        <div className="flex flex-col sm:grid sm:grid-cols-[1fr_auto_1fr] items-stretch sm:items-center gap-2.5 sm:gap-3">
          <div className="hidden sm:block" />

          <div className="grid grid-cols-3 sm:flex justify-center gap-1.5 sm:gap-2 p-1 rounded-2xl bg-[#07151a]/90 border border-teal-900/40 w-full sm:w-auto sm:min-w-[340px]">
            <button
              type="button"
              onClick={() => setTab("posts")}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                tab === "posts"
                  ? "bg-gradient-to-r from-teal-500/20 to-cyan-500/20 text-teal-200 border border-teal-400/40 shadow-[0_0_16px_-6px_rgba(45,212,191,0.5)]"
                  : "text-slate-400 border border-transparent hover:text-slate-200 hover:bg-[#0b1f26]"
              }`}
            >
              <FileText
                size={15}
                className={tab === "posts" ? "text-teal-300" : "text-slate-500"}
              />
              <span>Posts</span>
            </button>

            <button
              type="button"
              onClick={() => setTab("users")}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                tab === "users"
                  ? "bg-gradient-to-r from-teal-500/20 to-cyan-500/20 text-teal-200 border border-teal-400/40 shadow-[0_0_16px_-6px_rgba(45,212,191,0.5)]"
                  : "text-slate-400 border border-transparent hover:text-slate-200 hover:bg-[#0b1f26]"
              }`}
            >
              <UserRound
                size={15}
                className={tab === "users" ? "text-teal-300" : "text-slate-500"}
              />
              <span>Users</span>
            </button>

            <button
              type="button"
              onClick={() => setTab("groups")}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                tab === "groups"
                  ? "bg-gradient-to-r from-teal-500/20 to-cyan-500/20 text-teal-200 border border-teal-400/40 shadow-[0_0_16px_-6px_rgba(45,212,191,0.5)]"
                  : "text-slate-400 border border-transparent hover:text-slate-200 hover:bg-[#0b1f26]"
              }`}
            >
              <Users
                size={15}
                className={
                  tab === "groups" ? "text-teal-300" : "text-slate-500"
                }
              />
              <span>Groups</span>
            </button>
          </div>

          {tab === "groups" && (
            <div className="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
              {!loadingGroups ? (
                <span className="text-xs font-medium text-teal-300/80 px-2.5 py-1.5 rounded-lg bg-teal-500/10 border border-teal-500/20 shrink-0">
                  {groupsTotal} {groupsTotal === 1 ? "group" : "groups"}
                </span>
              ) : (
                <span className="sm:hidden" />
              )}

              <button
                type="button"
                onClick={() => setCreatingGroupOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-semibold text-xs transition cursor-pointer shrink-0"
              >
                <Plus size={14} />
                <span>{creatingGroupOpen ? "Close" : "New Group"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {tab === "groups" && creatingGroupOpen && (
        <form
          onSubmit={handleCreateGroup}
          className="p-4 sm:p-6 border-b border-teal-900/35 bg-[#07151a]/90 space-y-3.5"
        >
          {groupError && (
            <div className="p-3 rounded-lg bg-rose-950/50 border-l-4 border-rose-500 text-rose-200 text-sm">
              {groupError}
            </div>
          )}
          <input
            type="text"
            placeholder="Group name"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none"
            required
          />
          <textarea
            placeholder="Description (optional)"
            value={groupDescription}
            onChange={(e) => setGroupDescription(e.target.value)}
            rows={2}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none resize-none"
          />
          <button
            type="submit"
            disabled={submittingGroup}
            className="px-5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            {submittingGroup ? "Creating..." : "Create Group"}
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-400">
          Loading {tab}...
        </div>
      ) : tab === "posts" ? (
        posts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No posts found
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onUpdate={(u) =>
                setPosts((prev) => prev.map((p) => (p.id === u.id ? u : p)))
              }
              onDelete={(id) =>
                setPosts((prev) => prev.filter((p) => p.id !== id))
              }
            />
          ))
        )
      ) : tab === "users" ? (
        users.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No users found
          </div>
        ) : (
          users.map((u) => (
            <Link
              key={u.id}
              to={`/profile/${u.username}`}
              className="flex items-center gap-3.5 p-4 border-b border-teal-900/25 hover:bg-[#07151a]/50 transition"
            >
              <img
                src={
                  u.avatarUrl ||
                  `https://api.dicebear.com/9.x/identicon/svg?seed=${u.username}`
                }
                alt={u.displayName}
                className="w-11 h-11 rounded-full object-cover bg-[#08171c] border border-teal-500/20 shrink-0"
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-100 truncate">
                  {u.displayName}
                </div>
                <div className="text-sm text-teal-400/75 truncate">
                  @{u.username}
                </div>
                {u.bio && (
                  <p className="text-sm text-slate-300 mt-1 break-words">
                    {u.bio}
                  </p>
                )}
              </div>
            </Link>
          ))
        )
      ) : groups.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-400">
          {debouncedQuery
            ? "No groups found"
            : "No groups yet. Create the first one."}
        </div>
      ) : (
        <div className="divide-y divide-teal-900/25">
          {groups.map((group) => (
            <div
              key={group.id}
              className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#07151a]/60 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <Link
                  to={`/groups/${group.id}`}
                  className="h-12 w-12 rounded-xl border border-teal-500/25 bg-[#08171c] flex items-center justify-center overflow-hidden shrink-0 hover:border-teal-400/50 transition-colors"
                >
                  {group.avatarUrl ? (
                    <img
                      src={group.avatarUrl}
                      alt={group.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-base font-bold text-teal-300 uppercase">
                      {group.name.slice(0, 1)}
                    </span>
                  )}
                </Link>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      to={`/groups/${group.id}`}
                      className="text-base font-bold text-slate-100 hover:text-teal-300 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>{group.name}</span>
                      <ArrowUpRight size={15} className="text-teal-400/80" />
                    </Link>
                    {group.isOwner && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-500/15 border border-teal-400/30 text-teal-300 text-[11px] font-medium">
                        <Crown size={11} />
                        <span>Creator</span>
                      </span>
                    )}
                  </div>

                  {group.description && (
                    <p className="text-sm text-slate-400 line-clamp-2">
                      {group.description}
                    </p>
                  )}

                  <div className="flex items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Users size={13} className="text-teal-400/80" />
                      {group.membersCount} members
                    </span>
                    {group.owner && <span>by @{group.owner.username}</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 sm:self-center">
                <Link
                  to={`/groups/${group.id}`}
                  className="px-3.5 py-2 rounded-xl bg-[#08171c] border border-teal-500/20 hover:border-teal-400/45 text-xs font-semibold text-slate-200 transition"
                >
                  Open
                </Link>

                {!group.isOwner && (
                  <button
                    type="button"
                    onClick={() => handleToggleMembership(group)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      group.isMember
                        ? "bg-[#08171c] border border-teal-500/25 text-slate-300 hover:border-rose-500/40 hover:text-rose-200"
                        : "bg-teal-500/20 border border-teal-400/35 text-teal-200 hover:bg-teal-500/30"
                    }`}
                  >
                    {group.isMember ? "Leave" : "Join"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && hasMore && (
        <button
          type="button"
          disabled={isLoadingMore}
          onClick={handleLoadMore}
          className="w-full py-4 text-sky-400 hover:bg-[#07151a]/60 disabled:opacity-50 transition text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {isLoadingMore && <Loader2 size={15} className="animate-spin" />}
          <span>{isLoadingMore ? "Loading..." : "Load more"}</span>
        </button>
      )}
    </div>
  );
}
