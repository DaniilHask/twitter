import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Home,
  Heart,
  Mail,
  User as UserIcon,
  Search,
  LogOut,
  Bell,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function Layout() {
  const { user, logout, unreadNotifications } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-4 py-3 rounded-full text-lg transition ${
      isActive
        ? "font-bold text-white bg-zinc-900"
        : "text-zinc-300 hover:bg-zinc-900/70"
    }`;

  return (
    <div className="min-h-screen max-w-5xl mx-auto flex">
      <aside className="w-64 border-r border-zinc-800 p-4 flex flex-col justify-between sticky top-0 h-screen">
        <div className="space-y-2">
          <Link
            to="/"
            className="block px-4 py-2 text-2xl font-black tracking-tight text-sky-500"
          >
            𝕏 Clone
          </Link>
          <nav className="space-y-1 mt-4">
            <NavLink to="/" end className={navClass}>
              <Home size={22} /> <span>Ribbon</span>
            </NavLink>
            <NavLink to="/explore" className={navClass}>
              <Search size={22} /> <span>Search</span>
            </NavLink>
            <NavLink to="/liked" className={navClass}>
              <Heart size={22} /> <span>Favorites</span>
            </NavLink>
            <NavLink to="/notifications" className={navClass}>
              <div className="relative">
                <Bell size={22} />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-sky-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                    {unreadNotifications}
                  </span>
                )}
              </div>
              <span>Notification</span>
            </NavLink>
            <NavLink to="/messages" className={navClass}>
              <Mail size={22} /> <span>Messages</span>
            </NavLink>
            {user && (
              <NavLink to={`/profile/${user.username}`} className={navClass}>
                <UserIcon size={22} /> <span>Profile</span>
              </NavLink>
            )}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 rounded-full text-zinc-400 hover:text-red-400 hover:bg-zinc-900 transition w-full"
        >
          <LogOut size={20} /> <span>Logout</span>
        </button>
      </aside>

      <main className="flex-1 border-r border-zinc-800 min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}
