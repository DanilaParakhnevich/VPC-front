import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { IconDisc, IconLayers, IconMusic, IconUsers } from '../components/Icons';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, ready, login, register } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return (
      <div className="boot">
        <span className="boot-disc" />
      </div>
    );
  }

  if (user) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (mode === 'register' && !email.trim()) {
      setError('An email is required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
      } else {
        await register({ username: username.trim(), email: email.trim(), password });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <aside className="auth-art">
        <div className="auth-brand">
          <span className="mark" aria-hidden="true" />
          <div>
            <p className="brand-name">VPC</p>
            <p className="brand-sub">Virtual Private Collection</p>
          </div>
        </div>

        <div className="auth-disc" aria-hidden="true" />

        <blockquote className="auth-quote">
          A collection is a conversation between what you keep and what you let go.
        </blockquote>

        <ul className="auth-features">
          <li>
            <IconMusic /> Music — tracks, albums and mixes
          </li>
          <li>
            <IconUsers /> Artists and genres, properly linked
          </li>
          <li>
            <IconLayers /> Playlists of your own, starting with Liked Songs
          </li>
          <li>
            <IconDisc /> Roles that keep the collection in good hands
          </li>
        </ul>
      </aside>

      <main className="auth-panel">
        <form className="auth-card" onSubmit={submit}>
          <p className="eyebrow">{mode === 'login' ? 'Welcome back' : 'Create an account'}</p>
          <h1 className="auth-title">
            {mode === 'login' ? 'Sign in to your collection' : 'Start your collection'}
          </h1>
          <p className="auth-sub">
            {mode === 'login'
              ? 'Your shelf, exactly where you left it.'
              : 'One quiet place for the records you keep.'}
          </p>

          <div className="auth-form">
            <div className="field">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                className="input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="collector"
                autoComplete="username"
                minLength={3}
                maxLength={50}
                required
              />
            </div>

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : '••••••••'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={8}
                required
              />
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary btn-block auth-submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>

          <p className="auth-switch">
            {mode === 'login' ? (
              <>
                New here? <Link to="/register">Create an account</Link>
              </>
            ) : (
              <>
                Already collecting? <Link to="/login">Sign in</Link>
              </>
            )}
          </p>
        </form>
      </main>
    </div>
  );
}
