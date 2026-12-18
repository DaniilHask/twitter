import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Trash2, Send, MessageSquareOff } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activePartner, setActivePartner] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadConversations = async () => {
    const { data } = await api.get('/messages');
    setConversations(Array.isArray(data) ? data : []);
  };

  const openChat = async (partnerId: string) => {
    const { data } = await api.get(`/messages/${partnerId}`);
    setActivePartner(data.partner);
    setMessages(Array.isArray(data.messages) ? data.messages : []);
  };

  useEffect(() => {
    loadConversations();
    const initialUser = searchParams.get('user');
    if (initialUser) {
      openChat(initialUser);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = (msg: any) => {
      if (
        activePartner &&
        (msg.senderId === activePartner.id || msg.receiverId === activePartner.id)
      ) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      loadConversations();
    };
    socket.on('message:new', handleNewMessage);
    return () => {
      socket.off('message:new', handleNewMessage);
    };
  }, [socket, activePartner]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePartner || !text.trim()) return;
    const content = text.trim();
    setText('');

    const { data } = await api.post(`/messages/${activePartner.id}`, { content });
    if (data?.id) {
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
    }
    await loadConversations();
  };

  return (
    <div className="flex h-screen text-slate-100 bg-[#040c10]">
      <div className="w-72 sm:w-80 shrink-0 border-r border-teal-900/35 bg-[#050f13]/85 overflow-y-auto flex flex-col">
        <div className="p-4 font-bold text-lg tracking-tight text-white border-b border-teal-900/35 sticky top-0 bg-[#050f13]/95 backdrop-blur-md z-10">
          Messages
        </div>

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
            <div className="px-4 sm:px-6 py-3.5 border-b border-teal-900/35 bg-[#050f13]/85 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getAvatarUrl(activePartner)}
                  alt={activePartner.displayName || activePartner.username}
                  className="h-10 w-10 rounded-full object-cover border border-teal-400/30 bg-[#08171c] shrink-0"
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
                      {!isMine && (
                        <img
                          src={getAvatarUrl(activePartner)}
                          alt={activePartner.displayName || activePartner.username}
                          className="h-7 w-7 rounded-full object-cover border border-teal-500/25 bg-[#08171c] shrink-0"
                        />
                      )}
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

           <form
              onSubmit={handleSend}
              className="p-3.5 sm:p-4 border-t border-teal-900/35 bg-[#050f13]/85 flex items-center gap-2.5 overflow-hidden"
            >
              <input
                type="text"
                maxLength={2000}
                placeholder="Write a message..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-[#050e12] border border-[#16323a] text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 outline-none"
              />
              <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                {text.length}/2000
              </span>
              <button
                type="submit"
                disabled={!text.trim() || text.length > 2000}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-semibold text-sm transition cursor-pointer shrink-0"
              >
                <Send size={15} />
                <span>Send</span>
              </button>
            </form>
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