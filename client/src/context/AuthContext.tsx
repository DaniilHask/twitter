import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { api, API_URL } from "../api/client";
import { AuthContext } from "./useAuth";

export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  emailVerified: boolean;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const connectSocket = (token: string) => {
    const s = io(API_URL, { auth: { token } });
    setSocket(s);
    return s;
  };

  const refreshUser = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<User>("/auth/me");
      const notifRes = await api.get("/notifications");
      setUnreadNotifications(notifRes.data.unreadCount || 0);
      setUser(data);
    } catch {
      localStorage.removeItem("token");
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    let ignore = false;
    const s = io(API_URL, { auth: { token } });

    Promise.all([
      api.get<User>("/auth/me"),
      api.get("/notifications"),
    ])
      .then(([userRes, notifRes]) => {
        if (ignore) return;
        setUser(userRes.data);
        setUnreadNotifications(notifRes.data.unreadCount || 0);
        setSocket(s);
      })
      .catch(() => {
        if (ignore) return;
        localStorage.removeItem("token");
        setUser(null);
        s.disconnect();
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
      s.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNewNotif = () => {
      setUnreadNotifications((prev) => prev + 1);
    };
    socket.on("notification:new", handleNewNotif);
    return () => {
      socket.off("notification:new", handleNewNotif);
    };
  }, [socket]);

  const login = (token: string, userData: User) => {
    localStorage.setItem("token", token);
    setUser(userData);
    socket?.disconnect();
    connectSocket(token);
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      //ignore
    }
    localStorage.removeItem("token");
    socket?.disconnect();
    setSocket(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        socket,
        loading,
        login,
        logout,
        refreshUser,
        unreadNotifications,
        setUnreadNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
