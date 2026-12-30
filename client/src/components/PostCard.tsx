import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  Trash2,
  CornerDownRight,
  Repeat2,
  MessageCircle,
  Eye,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth"
import { ConfirmModal } from "./ConfirmModal";
import { getErrorMessage } from "../../../server/src/utils/getErrorMessage";

export interface PostItem {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  likesCount: number;
  isLiked: boolean;
  repostsCount?: number;
  isReposted?: boolean;
  commentsCount?: number;
  viewsCount?: number;
  hasViewed?: boolean;
  postedAsGroup?: boolean;
  groupId?: string | null;
  group?: {
    id: string;
    name: string;
    slug?: string;
    avatarUrl?: string | null;
    ownerId?: string;
  } | null;
  repostedBy?: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  } | null;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
}

interface CommentNode {
  id: string;
  postId: string;
  parentId: string | null;
  content: string;
  createdAt: string;
  likesCount?: number;
  isLiked?: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  replies?: CommentNode[];
}

interface Props {
  post: PostItem;
  onUpdate: (updated: PostItem) => void;
  onDelete: (id: string) => void;
  onSelectHashtag?: (tag: string) => void;
  repostedBy?: { id: string; username: string; displayName: string } | null;
  autoOpenComments?: boolean;
  focusCommentId?: string | null;
}

type DeleteTarget =
  | { kind: "post" }
  | { kind: "comment"; commentId: string; isReply: boolean }
  | null;

function updateCommentInTree(
  nodes: CommentNode[],
  commentId: string,
  updater: (node: CommentNode) => CommentNode,
): CommentNode[] {
  return nodes.map((node) => {
    const nextNode = node.id === commentId ? updater(node) : node;
    if (nextNode.replies && nextNode.replies.length > 0) {
      return {
        ...nextNode,
        replies: updateCommentInTree(nextNode.replies, commentId, updater),
      };
    }
    return nextNode;
  });
}

function renderContentWithMentionsAndTags(
  text: string,
  onSelectHashtag?: (tag: string) => void,
) {
  const parts = text.split(/(@[a-zA-Z0-9_]+|#[a-zA-Z0-9_а-яА-ЯёЁіІїЇєЄґҐ]+)/g);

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

export function PostCard({
  post,
  onUpdate,
  onDelete,
  onSelectHashtag,
  autoOpenComments,
  focusCommentId,
}: Props) {
  const { user } = useAuth();

  const cardRef = useRef<HTMLElement | null>(null);
  const viewSentRef = useRef(false);
  const [commentError, setCommentError] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(Boolean(autoOpenComments));
  const [comments, setComments] = useState<CommentNode[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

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

  const canDeletePost = Boolean(
    user &&
    (user.id === post.author.id ||
      (isGroupPost && user.id === post.group?.ownerId)),
  );

  const postRef = useRef(post);
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    postRef.current = post;
    onUpdateRef.current = onUpdate;
  });

  useEffect(() => {
    const el = cardRef.current;
    if (!el || viewSentRef.current || postRef.current.hasViewed) return;

    const observer = new IntersectionObserver(
      async (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !viewSentRef.current) {
          viewSentRef.current = true;
          observer.disconnect();
          try {
            const currentPost = postRef.current;
            const { data } = await api.post(`/posts/${currentPost.id}/view`);
            const nextViews = Number(data?.viewsCount);
            onUpdateRef.current({
              ...currentPost,
              viewsCount: Number.isFinite(nextViews)
                ? nextViews
                : (currentPost.viewsCount ?? 0),
              hasViewed: true,
            });
          } catch {
            //ignore
          }
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [post.id, post.hasViewed]);

  const scrolledCommentRef = useRef<string | null>(null);

  useEffect(() => {
    if (!commentsOpen || !focusCommentId || comments.length === 0) return;

    const scrollKey = `${post.id}:${focusCommentId}`;
    if (scrolledCommentRef.current === scrollKey) return;

    const target = document.getElementById(`comment-${focusCommentId}`);
    if (target) {
      scrolledCommentRef.current = scrollKey;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [commentsOpen, focusCommentId, comments, post.id]);

  useEffect(() => {
    if (!focusCommentId) {
      scrolledCommentRef.current = null;
    }
  }, [focusCommentId]);

  useEffect(() => {
    if (!autoOpenComments) return;
    let ignore = false;

    api
      .get<CommentNode[] | { items?: CommentNode[] }>(
        `/posts/${post.id}/comments`,
      )
      .then(({ data }) => {
        if (ignore) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : [];
        setCommentsOpen(true);
        setCommentError("");
        setComments(list);
      })
      .catch((err: unknown) => {
        if (ignore) return;
        setCommentError(getErrorMessage(err, "Failed to load comments"));
      });

    return () => {
      ignore = true;
    };
  }, [autoOpenComments, post.id]);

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
      onUpdate({
        ...post,
        isLiked: true,
        likesCount: currentLikes + 1,
      });
    }
  };

  const toggleRepost = async () => {
    const current = Number(post.repostsCount) || 0;
    if (post.isReposted) {
      await api.delete(`/posts/${post.id}/repost`);
      onUpdate({
        ...post,
        isReposted: false,
        repostsCount: Math.max(0, current - 1),
      });
    } else {
      await api.post(`/posts/${post.id}/repost`);
      onUpdate({
        ...post,
        isReposted: true,
        repostsCount: current + 1,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");

    try {
      if (deleteTarget.kind === "post") {
        await api.delete(`/posts/${post.id}`);
        setDeleteTarget(null);
        onDelete(post.id);
      } else {
        const { data } = await api.delete<{ deletedCount?: number }>(
          `/posts/${post.id}/comments/${deleteTarget.commentId}`,
        );
        const removed = Number(data?.deletedCount) || 1;
        onUpdate({
          ...post,
          commentsCount: Math.max(
            0,
            (Number(post.commentsCount) || 0) - removed,
          ),
        });
        setDeleteTarget(null);
        await fetchComments();
      }
    } catch (err: unknown) {
      setDeleteError(
        getErrorMessage(
          err,
          deleteTarget.kind === "post"
            ? "Failed to delete post."
            : "Failed to delete comment.",
        ),
      );
    } finally {
      setDeleting(false);
    }
  };

  const toggleCommentLike = async (comment: CommentNode) => {
    const currentLikes = Number(comment.likesCount) || 0;
    const nextLiked = !comment.isLiked;
    const nextCount = nextLiked
      ? currentLikes + 1
      : Math.max(0, currentLikes - 1);

    setComments((prev) =>
      updateCommentInTree(prev, comment.id, (node) => ({
        ...node,
        isLiked: nextLiked,
        likesCount: nextCount,
      })),
    );

    try {
      const endpoint = `/posts/${post.id}/comments/${comment.id}/like`;
      const { data } = nextLiked
        ? await api.post(endpoint)
        : await api.delete(endpoint);

      if (
        typeof data?.likesCount === "number" ||
        typeof data?.isLiked === "boolean"
      ) {
        setComments((prev) =>
          updateCommentInTree(prev, comment.id, (node) => ({
            ...node,
            isLiked:
              typeof data.isLiked === "boolean" ? data.isLiked : node.isLiked,
            likesCount:
              typeof data.likesCount === "number"
                ? data.likesCount
                : node.likesCount,
          })),
        );
      }
    } catch (err: unknown) {
      setComments((prev) =>
        updateCommentInTree(prev, comment.id, (node) => ({
          ...node,
          isLiked: comment.isLiked,
          likesCount: currentLikes,
        })),
      );
      setCommentError(getErrorMessage(err, "Failed to update comment like"));
    }
  };

  const fetchComments = useCallback(async () => {
    setLoadingComments(true);
    try {
      const { data } = await api.get<CommentNode[] | { items?: CommentNode[] }>(
        `/posts/${post.id}/comments`,
      );
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.items)
          ? data.items
          : [];
      setComments(list);
    } catch (err: unknown) {
      setCommentError(getErrorMessage(err, "Failed to load comments"));
    } finally {
      setLoadingComments(false);
    }
  }, [post.id]);

  const handleToggleComments = () => {
    const nextState = !commentsOpen;
    setCommentsOpen(nextState);
    setCommentError("");
    if (nextState && comments.length === 0) {
      fetchComments();
    }
  };

  const handleAddComment = async (
    e: React.FormEvent,
    parentId: string | null = null,
  ) => {
    e.preventDefault();
    const content = (parentId ? replyText : commentText).trim();
    if (!content) return;

    setCommentError("");

    try {
      await api.post(`/posts/${post.id}/comments`, { content, parentId });

      if (parentId) {
        setReplyText("");
        setReplyToId(null);
      } else {
        setCommentText("");
      }

      onUpdate({
        ...post,
        commentsCount: (Number(post.commentsCount) || 0) + 1,
      });

      await fetchComments();
    } catch (err: unknown) {
      const apiErr = err as {
        response?: {
          data?: {
            message?: string;
            errors?: Array<{ message?: string }>;
          };
        };
      };
      const data = apiErr?.response?.data;
      const fieldMsg = Array.isArray(data?.errors)
        ? data.errors[0]?.message
        : null;
      setCommentError(
        fieldMsg || getErrorMessage(err, "Failed to post comment"),
      );
    }
  };

  const renderCommentItem = (comment: CommentNode, depth = 0) => {
    const isOwner = Boolean(user && user.id === comment.author.id);
    const isHighlighted = Boolean(
      focusCommentId && comment.id === focusCommentId,
    );
    const commentAvatar =
      comment.author.avatarUrl ||
      `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(comment.author.username)}`;
    const commentLikes = Number(comment.likesCount) || 0;
    return (
      <div
        key={comment.id}
        id={`comment-${comment.id}`}
        className={`${
          depth > 0 ? "ml-6 pl-3 border-l border-teal-900/40 mt-2.5" : "mt-3"
        } ${
          isHighlighted
            ? "rounded-xl bg-teal-500/10 ring-1 ring-teal-400/60 p-2 -mx-2 transition-colors"
            : ""
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <Link
            to={`/profile/${comment.author.username}`}
            className="shrink-0 mt-0.5"
          >
            <img
              src={commentAvatar}
              alt={comment.author.displayName}
              className="w-7 h-7 rounded-full object-cover bg-[#08171c] border border-teal-500/20"
            />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs">
              {depth > 0 && (
                <CornerDownRight
                  size={13}
                  className="text-teal-500/70 shrink-0"
                />
              )}
              <Link
                to={`/profile/${comment.author.username}`}
                className="font-semibold text-slate-200 hover:underline truncate"
              >
                {comment.author.displayName}
              </Link>
              <span className="text-slate-500 truncate">
                @{comment.author.username}
              </span>
              <span className="text-slate-600 shrink-0">
                ·{" "}
                {new Date(comment.createdAt).toLocaleString([], {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-200 whitespace-pre-wrap break-words">
              {renderContentWithMentionsAndTags(
                comment.content,
                onSelectHashtag,
              )}
            </p>

            <div className="mt-1.5 flex items-center gap-4 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => toggleCommentLike(comment)}
                className={`inline-flex items-center gap-1 transition cursor-pointer ${
                  comment.isLiked ? "text-teal-300" : "hover:text-teal-300"
                }`}
              >
                <Heart
                  size={13}
                  fill={comment.isLiked ? "currentColor" : "none"}
                />
                <span>{commentLikes}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReplyToId(replyToId === comment.id ? null : comment.id);
                  setReplyText("");
                }}
                className="hover:text-teal-300 cursor-pointer"
              >
                Reply
              </button>
            </div>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setDeleteError("");
                setDeleteTarget({
                  kind: "comment",
                  commentId: comment.id,
                  isReply: depth > 0,
                });
              }}
              title="Delete comment"
              className="text-slate-500 hover:text-rose-500 p-1 rounded transition cursor-pointer shrink-0"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {replyToId === comment.id && (
          <form
            onSubmit={(e) => handleAddComment(e, comment.id)}
            className="mt-2 ml-9 flex gap-2"
          >
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to @${comment.author.username}...`}
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#050e12] border border-[#16323a] text-xs text-slate-100 outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={!replyText.trim()}
              className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              Send
            </button>
          </form>
        )}

        {comment.replies?.map((reply) => renderCommentItem(reply, depth + 1))}
      </div>
    );
  };

  const isRepost = Boolean(post.repostedBy);

  const modalTitle =
    deleteTarget?.kind === "comment"
      ? deleteTarget.isReply
        ? "Delete reply?"
        : "Delete comment?"
      : isGroupPost
        ? "Delete group post?"
        : "Delete post?";

  const modalMessage = deleteError
    ? deleteError
    : deleteTarget?.kind === "comment"
      ? deleteTarget.isReply
        ? "This reply will be permanently removed. This action cannot be undone."
        : "This comment and any replies under it will be permanently removed. This action cannot be undone."
      : isGroupPost
        ? `This post will be permanently removed from ${post.group?.name || "this group"}. This action cannot be undone.`
        : "This post will be permanently removed from your profile and feed. This action cannot be undone.";

  return (
    <article
      ref={cardRef}
      className={`border-b border-teal-900/25 p-4 transition ${
        isRepost
          ? "bg-[#07181e]/60 hover:bg-[#091e26]/70"
          : "hover:bg-[#07151a]/50"
      }`}
    >
      {post.repostedBy && (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl bg-emerald-500/5 border border-emerald-500/15 px-3 py-1.5 text-xs">
          <Repeat2 size={14} className="text-emerald-400 shrink-0" />
          <Link
            to={`/profile/${post.repostedBy.username}`}
            className="flex items-center gap-2 min-w-0 group"
          >
            <img
              src={
                post.repostedBy.avatarUrl ||
                `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(post.repostedBy.username)}`
              }
              alt={post.repostedBy.displayName}
              className="w-5 h-5 rounded-full object-cover bg-[#08171c] border border-emerald-400/30 shrink-0"
            />
            <span className="font-semibold text-emerald-300 group-hover:underline truncate">
              {post.repostedBy.displayName}
            </span>
            <span className="text-slate-400 truncate">
              @{post.repostedBy.username}
            </span>
          </Link>
          <span className="text-slate-500 shrink-0">reposted</span>
        </div>
      )}

      <div
        className={
          isRepost
            ? "flex gap-3 rounded-2xl border border-emerald-500/20 bg-[#051015]/75 p-3"
            : "flex gap-3"
        }
      >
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
              {isRepost && (
                <span className="px-1.5 py-0.5 text-[11px] rounded bg-teal-500/10 text-teal-300 border border-teal-500/20 shrink-0">
                  Original post
                </span>
              )}
              <span className="text-slate-500 text-xs shrink-0">
                ·{" "}
                {new Date(post.createdAt).toLocaleString([], {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </div>

            {canDeletePost && (
              <button
                type="button"
                onClick={() => {
                  setDeleteError("");
                  setDeleteTarget({ kind: "post" });
                }}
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

          <div className="mt-3 flex items-center gap-6 text-sm text-slate-400">
            <button
              type="button"
              onClick={toggleLike}
              className={`flex items-center gap-1.5 transition cursor-pointer ${
                post.isLiked ? "text-teal-300" : "hover:text-teal-300"
              }`}
            >
              <Heart size={18} fill={post.isLiked ? "currentColor" : "none"} />
              <span>{Number(post.likesCount) || 0}</span>
            </button>

            <button
              type="button"
              onClick={toggleRepost}
              className={`flex items-center gap-1.5 transition cursor-pointer ${
                post.isReposted ? "text-emerald-400" : "hover:text-emerald-400"
              }`}
            >
              <Repeat2 size={18} />
              <span>{Number(post.repostsCount) || 0}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleComments}
              className={`flex items-center gap-1.5 transition cursor-pointer ${
                commentsOpen ? "text-sky-400" : "hover:text-sky-400"
              }`}
            >
              <MessageCircle size={18} />
              <span>{Number(post.commentsCount) || 0}</span>
            </button>

            <div
              title="Unique views"
              className="flex items-center gap-1.5 text-slate-500 select-none"
            >
              <Eye size={18} />
              <span>{Number(post.viewsCount) || 0}</span>
            </div>
          </div>

          {commentsOpen && (
            <div className="mt-4 pt-3 border-t border-teal-900/25">
              <form
                onSubmit={(e) => handleAddComment(e, null)}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#050e12] border border-[#16323a] text-sm text-slate-100 outline-none focus:border-teal-400"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-sm font-semibold text-slate-950 cursor-pointer"
                >
                  Send
                </button>
              </form>
              {commentError && (
                <p className="mt-2 text-xs text-rose-400">{commentError}</p>
              )}

              {loadingComments ? (
                <p className="mt-3 text-xs text-slate-500">
                  Loading comments...
                </p>
              ) : comments.length > 0 ? (
                <div className="mt-2">
                  {comments.map((comment) => renderCommentItem(comment))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">No comments yet.</p>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={modalTitle}
        message={modalMessage}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteError("");
          setDeleteTarget(null);
        }}
      />
    </article>
  );
}
