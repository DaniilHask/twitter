import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MessageSquare, MessageSquareOff } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from "../context/useAuth"
import { ComposerInput } from '../components/ComposerInput';

interface MessagePartner {
  id: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}

interface DirectMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt?: string;
}

interface ConversationItem {
  partner: MessagePartner;
  lastMessage?: {
    content?: string;
    createdAt?: string;
  } | null;
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const response = (
      err as {
        response?: {
          data?: {
            errors?: Array<{ message?: unknown }>;
            message?: unknown;
          };
        };
      }
    ).response;
    const firstValidationMsg = response?.data?.errors?.[0]?.message;
    if (typeof firstValidationMsg === 'string') return firstValidationMsg;
    if (typeof response?.data?.message === 'string') return response.data.message;
  }
  return fallback;
}

function getAvatarUrl(person?: {
  username?: string;
  avatarUrl?: string | null;
}) {
  if (person?.avatarUrl) return person.avatarUrl;
  const seed = encodeURIComponent(person?.username || 'user');
  return `https://api.dicebear.com/9.x/identicon/svg?seed=${seed}`;
}

export function MessagesPage() {
  const { user, socket } = useAuth();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activePartner, setActivePartner] = useState<MessagePartner | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    const { data } = await api.get<ConversationItem[]>('/messages');
    setConversations(Array.isArray(data) ? data : []);
  }, []);

  const openChat = useCallback(async (partnerId: string) => {
    const { data } = await api.get<{
      partner: MessagePartner;
      messages?: DirectMessage[];
    }>(`/messages/${partnerId}`);
    setActivePartner(data.partner);
    setMessages(Array.isArray(data.messages) ? data.messages : []);
    setError('');
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initialUser = searchParams.get('user');

    const init = async () => {
      const convRes = await api.get<ConversationItem[]>('/messages');
      if (cancelled) return;
      setConversations(Array.isArray(convRes.data) ? convRes.data : []);

      if (initialUser) {
        const chatRes = await api.get<{
          partner: MessagePartner;
          messages?: DirectMessage[];
        }>(`/messages/${initialUser}`);
        if (cancelled) return;
        setActivePartner(chatRes.data.partner);
        setMessages(Array.isArray(chatRes.data.messages) ? chatRes.data.messages : []);
        setError('');
      }
    };

    void init();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = (msg: DirectMessage) => {
      if (
        activePartner &&
        (msg.senderId === activePartner.id || msg.receiverId === activePartner.id)
      ) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
        );
      }
      void loadConversations();
    };
    socket.on('message:new', handleNewMessage);
    return () => {
      socket.off('message:new', handleNewMessage);
    };
  }, [socket, activePartner, loadConversations]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!activePartner || !content || content.length > 2000 || sending) return;

    setSending(true);
    setError('');
    setText('');

    try {
      const { data } = await api.post<DirectMessage>(
        `/messages/${activePartner.id}`,
        { content },
      );
      if (data?.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.id) ? prev : [...prev, data],
        );
      }
      await loadConversations();
    } catch (err: unknown) {
      setText(content);
      setError(getApiErrorMessage(err, 'Failed to send message'));
    } finally {
      setSending(false);
    }
  };

  const partnerProfileUrl = activePartner?.username
    ? `/profile/${activePartner.username}`
    : null;

  return (
    <div className="flex h-screen text-slate-100 bg-[#040c10]">
      <div className="w-72 sm:w-80 shrink-0 border-r border-teal-900/35 bg-[#050f13]/85 overflow-y-auto flex flex-col">
        <header className="sticky top-0 z-10 bg-[#050f13]/85 backdrop-blur-xl border-b border-teal-900/35 px-4 py-4 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <MessageSquare size={18} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-white truncate">
              Messages
            </h1>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {conversations.length}{' '}
              {conversations.length === 1 ? 'conversation' : 'conversations'}
            </p>
          </div>
        </header>

        {conversations.length === 0 && (
          <div className="p-5 text-xs text-slate-400 leading-relaxed flex flex-col items-start gap-2">
            <MessageSquareOff size={18} className="text-teal-400/70" />
            <p>
              No conversations yet. Open any user&apos;s profile and click the message icon to start.
            </p>
          </div>
        )}

        <div className="divide-y divide-teal-900/20">
          {conversations.map((c) => {
            const isSelected = activePartner?.id === c.partner.id;
            return (
              <div
                key={c.partner.id}
                className={`group flex items-center justify-between gap-2 px-3.5 py-3 transition ${
                  isSelected
                    ? 'bg-teal-500/15 border-l-2 border-teal-400'
                    : 'hover:bg-[#08171c]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openChat(c.partner.id)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <img
                    src={getAvatarUrl(c.partner)}
                    alt={c.partner.displayName || c.partner.username}
                    className="h-10 w-10 rounded-full object-cover border border-teal-500/25 bg-[#08171c] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-100 truncate">
                      {c.partner.displayName || c.partner.username}
                    </div>
                    <div className="text-xs text-teal-400/75 truncate">
                      @{c.partner.username}
                    </div>
                    {c.lastMessage?.content && (
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {c.lastMessage.content}
                      </p>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        {activePartner ? (
          <>
            <div className="px-4 sm:px-6 py-4 border-b border-teal-900/35 bg-[#050f13]/85 backdrop-blur-xl flex items-center justify-between gap-3">
              {partnerProfileUrl ? (
                <Link
                  to={partnerProfileUrl}
                  className="flex items-center gap-3 min-w-0 group rounded-xl transition hover:opacity-90"
                >
                  <img
                    src={getAvatarUrl(activePartner)}
                    alt={activePartner.displayName || activePartner.username}
                    className="h-9 w-9 rounded-full object-cover border border-teal-400/30 group-hover:border-teal-300 bg-[#08171c] shrink-0 transition"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-sm sm:text-base text-white truncate group-hover:text-teal-300 group-hover:underline transition">
                      {activePartner.displayName || activePartner.username}
                    </div>
                    <div className="text-xs text-teal-400/80 truncate">
                      @{activePartner.username}
                    </div>
                  </div>
                </Link>
              ) : (
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={getAvatarUrl(activePartner)}
                    alt={activePartner.displayName || activePartner.username}
                    className="h-9 w-9 rounded-full object-cover border border-teal-400/30 bg-[#08171c] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-sm sm:text-base text-white truncate">
                      {activePartner.displayName || activePartner.username}
                    </div>
                    <div className="text-xs text-teal-400/80 truncate">
                      @{activePartner.username}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  Start a new conversation with @{activePartner.username}.
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isMine &&
                        (partnerProfileUrl ? (
                          <Link
                            to={partnerProfileUrl}
                            title={`Open @${activePartner.username} profile`}
                            className="shrink-0"
                          >
                            <img
                              src={getAvatarUrl(activePartner)}
                              alt={activePartner.displayName || activePartner.username}
                              className="h-7 w-7 rounded-full object-cover border border-teal-500/25 hover:border-teal-300 bg-[#08171c] transition"
                            />
                          </Link>
                        ) : (
                          <img
                            src={getAvatarUrl(activePartner)}
                            alt={activePartner.displayName || activePartner.username}
                            className="h-7 w-7 rounded-full object-cover border border-teal-500/25 bg-[#08171c] shrink-0"
                          />
                        ))}
                      <div
                        className={`max-w-xs sm:max-w-md px-4 py-2.5 rounded-2xl text-sm break-words ${
                          isMine
                            ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 font-medium shadow-[0_6px_18px_-8px_rgba(20,184,166,0.6)]'
                            : 'bg-[#08171c] border border-teal-900/35 text-slate-100'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <ComposerInput
              value={text}
              onChange={setText}
              onSubmit={handleSend}
              placeholder="Write a message..."
              submitLabel="Send"
              submittingLabel="Sending..."
              submitting={sending}
              maxLength={2000}
              rows={1}
              allowImage={false}
              allowHashtagButton={false}
              error={error}
              onError={setError}
              textareaClassName="text-sm min-h-[42px] py-1"
              className="p-3.5 sm:p-4 border-t border-teal-900/35 bg-[#050f13]/85 overflow-hidden"
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            Select a conversation from the list
          </div>
        )}
      </div>
    </div>
  );
}