import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function MessagesPage() {
  const { user, socket } = useAuth();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activePartner, setActivePartner] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');

  const loadConversations = async () => {
    const { data } = await api.get('/messages');
    setConversations(data);
  };

  const openChat = async (partnerId: string) => {
    const { data } = await api.get(`/messages/${partnerId}`);
    setActivePartner(data.partner);
    setMessages(data.messages);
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
    await api.post(`/messages/${activePartner.id}`, { content: text });
    setText('');
  };

  return (
    <div className="flex h-screen">
      <div className="w-72 border-r border-zinc-800 overflow-y-auto">
        <div className="p-4 font-bold text-xl border-b border-zinc-800">Messages</div>
        {conversations.length === 0 && (
          <p className="p-4 text-sm text-zinc-500">
            No conversations. Go to any user's profile and click the message icon.
          </p>
        )}
        {conversations.map((c) => (
          <button
            key={c.partner.id}
            onClick={() => openChat(c.partner.id)}
            className={`w-full text-left p-4 border-b border-zinc-900 hover:bg-zinc-950 transition ${
              activePartner?.id === c.partner.id ? 'bg-zinc-900' : ''
            }`}
          >
            <div className="font-bold text-sm">{c.partner.displayName}</div>
            <div className="text-xs text-zinc-500">@{c.partner.username}</div>
            <p className="text-xs text-zinc-400 truncate mt-1">{c.lastMessage.content}</p>
          </button>
        ))}
      </div>

      <div className="flex-1 flex flex-col">
        {activePartner ? (
          <>
            <div className="p-4 border-b border-zinc-800 font-bold">
              {activePartner.displayName}{' '}
              <span className="text-zinc-500 font-normal text-sm">@{activePartner.username}</span>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3">
              {messages.map((m) => {
                const isMine = m.senderId === user?.id;
                return (
                  <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-xs px-4 py-2.5 rounded-2xl text-sm ${
                        isMine ? 'bg-sky-500 text-white' : 'bg-zinc-900 text-zinc-100'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSend} className="p-4 border-t border-zinc-800 flex gap-2">
              <input
                type="text"
                placeholder="Write a message..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-full bg-zinc-900 outline-none"
              />
              <button type="submit" className="px-5 py-2.5 rounded-full bg-sky-500 font-bold text-sm">
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-zinc-500">
            Select a conversation from the list
          </div>
        )}
      </div>
    </div>
  );
}