import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token')?.trim() || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!token) {
      setError('Password reset token is missing from the link.');
      return;
    }

    if (newPassword.length < 6) {
      setError('The password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', {
        token,
        newPassword,
      });
      setSuccess(data?.message || 'The password has been successfully updated.');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          'The reset link is invalid or has expired.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-black text-white">
      <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-8">
        <h1 className="text-3xl font-black text-sky-500 mb-2">𝕏 Clone</h1>
        <p className="text-zinc-400 mb-6">Set a new password</p>

        {!token && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/60 border border-red-800 text-red-300 text-sm">
            The password reset token is not found in the link. Please request a new reset.
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/60 border border-red-800 text-red-300 text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-sm space-y-2">
            <div>{success}</div>
            <Link
              to="/login"
              className="inline-block text-xs font-semibold underline text-emerald-200 hover:text-white"
            >
              Go to Login →
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            placeholder="New password (minimum 6 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
            required
          />
          <input
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-black border border-zinc-800 focus:border-sky-500 outline-none"
            required
          />

          <button
            type="submit"
            disabled={loading || !token}
            className="w-full py-3 rounded-full bg-sky-500 hover:bg-sky-600 disabled:opacity-50 font-bold text-white transition"
          >
            {loading ? 'Saving...' : 'Update Password'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-400">
          <Link to="/login" className="text-sky-500 hover:underline">
            Return to login
          </Link>
        </div>
      </div>
    </div>
  );
}