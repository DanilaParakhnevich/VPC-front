import { useEffect, useState, type FormEvent } from 'react';
import { api, type UserDraft } from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconPencil, IconSearch } from '../components/Icons';
import { Modal } from '../components/Modal';
import { PageHead } from '../components/PageHead';
import { Select } from '../components/Select';
import { formatDate } from '../lib/format';
import type { Role, User } from '../types';

const roleOptions: Role[] = ['USER', 'MODERATOR', 'ADMIN'];

const roleHint: Record<Role, string> = {
  USER: 'Listens, collects and keeps personal playlists.',
  MODERATOR: 'Edits albums, tracks and artists.',
  ADMIN: 'Full access, including account management.',
};

export function UsersPage() {
  const { token, user: me } = useAuth();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [usernameLike, setUsernameLike] = useState('');
  const [emailLike, setEmailLike] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setBusy(true);
    const timer = setTimeout(() => {
      api
        .listUsers(token, {
          usernameLike: usernameLike.trim() || undefined,
          emailLike: emailLike.trim() || undefined,
        })
        .then((list) => {
          if (!active) return;
          setUsers(list);
          setError(null);
        })
        .catch((cause: unknown) => {
          if (!active) return;
          setError(cause instanceof Error ? cause.message : 'Could not load accounts.');
          setUsers([]);
        })
        .finally(() => {
          if (active) setBusy(false);
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, usernameLike, emailLike]);

  const save = async (draft: UserDraft) => {
    if (!token || !editing) return;
    const updated = await api.updateUser(token, editing.id, draft);
    setUsers((current) =>
      current?.map((candidate) => (candidate.id === updated.id ? updated : candidate)) ?? [updated],
    );
    setEditing(null);
  };

  return (
    <>
      <PageHead
        eyebrow="Administration"
        title="Users"
        description="Every account in the collection, with the role and reach that comes with it."
      >
        <span className="section-meta">
          {users === null || busy ? 'Loading…' : `${users.length} accounts`}
        </span>
      </PageHead>

      <div className="filters">
        <label className="search">
          <IconSearch />
          <input
            value={usernameLike}
            onChange={(event) => setUsernameLike(event.target.value)}
            placeholder="Filter by username"
            aria-label="Filter accounts by username"
          />
        </label>
        <label className="search">
          <IconSearch />
          <input
            value={emailLike}
            onChange={(event) => setEmailLike(event.target.value)}
            placeholder="Filter by email"
            aria-label="Filter accounts by email"
          />
        </label>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {users === null ? (
        <p className="muted">Loading accounts…</p>
      ) : (
        <div className="manage-list">
          <div className="manage-row user-row manage-head">
            <span>Account</span>
            <span>Role</span>
            <span>Joined</span>
            <span />
          </div>
          {users.map((candidate) => {
            const isSelf = candidate.id === me?.id;
            return (
              <div className="manage-row user-row" key={candidate.id}>
                <div className="manage-main">
                  <Cover
                    title={candidate.username}
                    seed={candidate.email}
                    size="sm"
                    shape="round"
                    imageUrl={candidate.avatarUrl}
                  />
                  <div className="manage-text">
                    <p className="manage-title">
                      {candidate.username}
                      {isSelf && <span className="you-tag">You</span>}
                    </p>
                    <p className="manage-sub">{candidate.email}</p>
                    <span className={`badge-role mobile-role role-${candidate.role.toLowerCase()}`}>
                      {candidate.role}
                    </span>
                  </div>
                </div>
                <span className="manage-cell">
                  <span className={`badge-role role-${candidate.role.toLowerCase()}`}>{candidate.role}</span>
                </span>
                <span className="manage-cell">{formatDate(candidate.createdAt)}</span>
                <div className="user-actions">
                  <button
                    className="btn manage-edit"
                    onClick={() => setEditing(candidate)}
                    disabled={isSelf}
                    title={isSelf ? 'Edit your own details from Profile' : undefined}
                  >
                    <IconPencil size={13} />
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
          {users.length === 0 && <p className="empty">No accounts match those filters.</p>}
        </div>
      )}

      {editing && (
        <UserForm user={editing} onClose={() => setEditing(null)} onSubmit={save} />
      )}
    </>
  );
}

interface UserFormProps {
  user: User;
  onClose: () => void;
  onSubmit: (draft: UserDraft) => Promise<void>;
}

function UserForm({ user, onClose, onSubmit }: UserFormProps) {
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<Role>(user.role);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ username, email, role });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the account.');
      setBusy(false);
    }
  };

  return (
    <Modal eyebrow="Edit account" title={user.username} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="user-username">Username</label>
            <input
              id="user-username"
              className="input"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="user-email">Email</label>
            <input
              id="user-email"
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="user-role">Role</label>
          <Select
            id="user-role"
            value={role}
            options={roleOptions.map((option) => ({ value: option, label: option }))}
            onChange={(next) => setRole(next as Role)}
          />
          <span className="hint">{roleHint[role]}</span>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save account'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
