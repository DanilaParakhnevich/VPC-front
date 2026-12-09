import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconCheck, IconLogout } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { formatDate } from '../lib/format';
import type { Role } from '../types';

const roleScope: Record<Role, string> = {
  USER: 'Browse everything moderators and admins publish, play any track, and build your own playlists — Liked Songs is always there.',
  MODERATOR: 'Everything a listener can do, plus edit albums, tracks and artist profiles.',
  ADMIN: 'Full access — catalog editing and management of every account and role.',
};

export function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState(user?.username ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    const cleanEmail = email.trim();
    const cleanAvatar = avatarUrl.trim();

    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!cleanEmail) {
      setError('An email is required.');
      return;
    }
    if (password && password.length < 8) {
      setError('Passwords must be at least 8 characters.');
      return;
    }

    const patch: { username?: string; email?: string; password?: string; avatarUrl?: string } = {};
    if (cleanUsername !== user.username) patch.username = cleanUsername;
    if (cleanEmail !== user.email) patch.email = cleanEmail;
    if ((user.avatarUrl ?? '') !== cleanAvatar) patch.avatarUrl = cleanAvatar;
    if (password) patch.password = password;

    if (Object.keys(patch).length === 0) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
      return;
    }

    setSaving(true);
    try {
      await updateProfile(patch);
      setPassword('');
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <PageHead eyebrow="Account" title="Profile" description="Your identity in the collection.">
        <button className="btn" onClick={signOut}>
          <IconLogout size={15} />
          Sign out
        </button>
      </PageHead>

      <div className="profile-grid">
        <section className="card">
          <div className="profile-identity">
            <Cover
              title={user.username}
              seed={user.email || user.username}
              size="xl"
              shape="round"
              imageUrl={user.avatarUrl}
            />
            <div>
              <h2 className="profile-name">{user.username}</h2>
              <p className="profile-email">{user.email}</p>
            </div>
          </div>

          <div className="detail-list">
            <div className="detail-row">
              <span className="detail-key">Role</span>
              <span className="detail-val">
                <span className={`badge-role role-${user.role.toLowerCase()}`}>{user.role}</span>
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Member since</span>
              <span className="detail-val">{formatDate(user.createdAt)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Last login</span>
              <span className="detail-val">{formatDate(user.lastLoginAt)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">Avatar</span>
              <span className="detail-val">{user.avatarUrl ? 'Linked' : 'Not set'}</span>
            </div>
            <div className="detail-row">
              <span className="detail-key">User ID</span>
              <span className="detail-val">#{user.id}</span>
            </div>
          </div>

          <p className="role-scope">{roleScope[user.role]}</p>
        </section>

        <section className="card">
          <h2 className="card-title">Account details</h2>

          <form className="form-grid" onSubmit={submit}>
            <div className="form-row">
              <div className="field">
                <label htmlFor="profile-username">Username</label>
                <input
                  id="profile-username"
                  className="input"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  minLength={3}
                  maxLength={50}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="profile-email">Email</label>
                <input
                  id="profile-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="profile-avatar">Avatar URL</label>
              <input
                id="profile-avatar"
                className="input"
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                placeholder="https://…"
                autoComplete="photo"
              />
              <span className="hint">Leave empty to remove the linked avatar.</span>
            </div>

            <div className="field">
              <label htmlFor="profile-password">New password</label>
              <input
                id="profile-password"
                type="password"
                className="input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Leave empty to keep the current one"
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <div className="form-actions">
              <button className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              {saved && (
                <span className="saved-note">
                  <IconCheck size={14} /> Saved
                </span>
              )}
            </div>

            <p className="hint">Changes are stored by the VPC gateway and apply to this account.</p>
          </form>
        </section>
      </div>
    </>
  );
}
