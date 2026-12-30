import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Users, Plus, Crown, ArrowUpRight, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { useInfiniteScroll, type PaginatedResponse } from '../hooks/useInfiniteScroll';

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

export function GroupsPage() {
  const [total, setTotal] = useState(0);

  const [creatingOpen, setCreatingOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchGroupsPage = useCallback(async (pageNum: number) => {
    const { data } = await api.get<PaginatedResponse<GroupItem> | GroupItem[]>(
      `/groups?page=${pageNum}&limit=${PAGE_LIMIT}`,
    );

    if (Array.isArray(data)) {
      if (pageNum === 1) setTotal(data.length);
      return data;
    }

    const items = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.data)
        ? data.data
        : [];

    if (typeof data?.meta?.total === 'number') {
      setTotal(data.meta.total);
    } else if (pageNum === 1) {
      setTotal(items.length);
    }

    return data;
  }, []);

  const {
    items: groups,
    setItems: setGroups,
    hasMore,
    loading,
    loadingMore,
    reset,
    loadMore,
  } = useInfiniteScroll<GroupItem>({
    fetchPage: fetchGroupsPage,
    limit: PAGE_LIMIT,
    autoLoad: false,
  });

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post('/groups', { name, description });
      setName('');
      setDescription('');
      setCreatingOpen(false);
      reset();
    } catch (err: unknown) {
      const apiMessage =
        typeof err === 'object' && err !== null
          ? (err as { response?: { data?: { message?: unknown } } }).response
              ?.data?.message
          : undefined;
      setError(
        typeof apiMessage === 'string' ? apiMessage : 'Failed to create group',
      );
    } finally {
      setSubmitting(false);
    }
  };

   const handleToggleMembership = async (group: GroupItem) => {
    if (group.isMember) {
      await api.delete(`/groups/${group.id}/leave`);
    } else {
      await api.post(`/groups/${group.id}/join`);
    }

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
  };


  return (
    <div className="min-h-screen text-slate-100">
      <div className="sticky top-0 z-10 px-4 sm:px-6 py-4 border-b border-teal-900/35 bg-[#050f13]/85 backdrop-blur-xl flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Groups</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {loading
              ? 'Loading groups...'
              : `${total} ${total === 1 ? 'group' : 'groups'} · Communities where only the creator publishes posts`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreatingOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
        >
          <Plus size={16} />
          <span>{creatingOpen ? 'Close' : 'New Group'}</span>
        </button>
      </div>

      {creatingOpen && (
        <form
          onSubmit={handleCreateGroup}
          className="p-4 sm:p-6 border-b border-teal-900/35 bg-[#07151a]/90 space-y-3.5"
        >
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
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none resize-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            {submitting ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-sm text-slate-400">Loading groups...</div>
      ) : groups.length === 0 ? (
        <div className="p-8 text-sm text-slate-400">No groups yet. Create the first one.</div>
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
                    <p className="text-sm text-slate-400 line-clamp-2">{group.description}</p>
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
                        ? 'bg-[#08171c] border border-teal-500/25 text-slate-300 hover:border-rose-500/40 hover:text-rose-200'
                        : 'bg-teal-500/20 border border-teal-400/35 text-teal-200 hover:bg-teal-500/30'
                    }`}
                  >
                    {group.isMember ? 'Leave' : 'Join'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="w-full py-4 text-sky-400 hover:bg-[#07151a]/60 disabled:opacity-50 transition text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {loadingMore && <Loader2 size={15} className="animate-spin" />}
          <span>{loadingMore ? 'Loading...' : 'Load more'}</span>
        </button>
      )}
    </div>
  );
}