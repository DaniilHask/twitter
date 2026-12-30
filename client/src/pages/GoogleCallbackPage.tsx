import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth"

export function GoogleCallbackPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get(
      "token",
    );
    if (token) {
      localStorage.setItem("token", token);
      window.history.replaceState(null, "", "/");
      void refreshUser().then(() => navigate("/", { replace: true }));
    } else {
      navigate("/login", { replace: true });
    }
  }, [navigate, refreshUser]);

  return (
    <div className="p-8 text-center text-zinc-400">Sign in via Google...</div>
  );
}
