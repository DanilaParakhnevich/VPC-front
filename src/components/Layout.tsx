import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useLibrary } from '../library';
import { Cover } from './Cover';
import { PlayerBar } from './PlayerBar';
import { SubtitlesPanel } from './SubtitlesPanel';
import {
  IconChevron,
  IconCompass,
  IconDownload,
  IconHeart,
  IconLayers,
  IconLogout,
  IconPhoto,
  IconShield,
  IconSidebar,
  IconUser,
  IconUsers,
  IconVideo,
} from './Icons';

interface TabItem {
  to: string;
  label: string;
  icon: typeof IconCompass;
  end?: boolean;
}

const roleSummary = {
  USER: 'Listener · playlists',
  MODERATOR: 'Catalog editor',
  ADMIN: 'Full access',
} as const;

export function Layout() {
  const { user, logout } = useAuth();
  const { playlists } = useLibrary();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [subtitlesOpen, setSubtitlesOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('vpc-sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const menuRef = useRef<HTMLDivElement>(null);

  const likedPlaylist = playlists.find((playlist) => playlist.isDefault);
  const customPlaylists = playlists.filter((playlist) => !playlist.isDefault);
  const tabs: TabItem[] = [
    { to: '/browse', label: 'Browse', icon: IconCompass, end: true },
    { to: '/videos', label: 'Video', icon: IconVideo },
    { to: '/photos', label: 'Photos', icon: IconPhoto },
    { to: '/playlists', label: 'Playlists', icon: IconLayers, end: true },
    ...(likedPlaylist
      ? [{ to: `/playlists/${likedPlaylist.id}`, label: 'Liked songs', icon: IconHeart }]
      : []),
  ];
  const canModerate = Boolean(user && user.role !== 'USER');

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    try {
      localStorage.setItem('vpc-sidebar', sidebarCollapsed ? 'collapsed' : 'open');
    } catch {
      // storage may be unavailable; the toggle still works for this session
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const signOut = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div
      className={`shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}
    >
      <aside className="sidebar">
        <div className="sidebar-head">
          <div className="brand">
            <span className="mark" aria-hidden="true" />
            <div>
              <p className="brand-name">VPC</p>
              <p className="brand-sub">Virtual Private Collection</p>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-collapse"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <IconSidebar size={16} />
          </button>
        </div>

        <nav className="nav" aria-label="Main navigation">
          <div className="nav-tabs">
            {tabs.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `nav-item nav-tab${isActive ? ' is-active' : ''}`}
              >
                <Icon />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>

          {customPlaylists.length > 0 && (
            <div className="nav-library">
              <p className="nav-label">Your playlists</p>
              <div className="nav-playlists">
                {customPlaylists.map((playlist) => (
                  <NavLink
                    key={playlist.id}
                    to={`/playlists/${playlist.id}`}
                    className={({ isActive }) => `nav-playlist${isActive ? ' is-active' : ''}`}
                  >
                    <span className="nav-playlist-name">{playlist.title}</span>
                    <span className="nav-playlist-count">{playlist.trackCount}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          )}

          {canModerate && (
            <div className="nav-staff">
              <p className="nav-label">Studio</p>
              <NavLink
                to="/manage"
                className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
              >
                <IconShield />
                <span>Moderating</span>
              </NavLink>
              <NavLink
                to="/downloads"
                className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
              >
                <IconDownload />
                <span>Downloads</span>
              </NavLink>
              {user?.role === 'ADMIN' && (
                <NavLink
                  to="/users"
                  className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
                >
                  <IconUsers />
                  <span>Users</span>
                </NavLink>
              )}
            </div>
          )}
        </nav>

        <div className="sidebar-account">
          <div className="account-menu" ref={menuRef}>
            <button
              type="button"
              className="account-trigger"
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <Cover
                title={user?.username ?? '?'}
                seed={user?.email ?? 'vpc'}
                size="sm"
                shape="round"
                imageUrl={user?.avatarUrl}
              />
              <span className="user-chip-text">
                <span className="user-name">{user?.username}</span>
                <span className="user-email">{user?.email}</span>
              </span>
              <IconChevron size={12} className={`account-caret${menuOpen ? ' is-open' : ''}`} />
            </button>

            {menuOpen && user && (
              <div className="account-dropdown" role="menu">
                <div className="account-head">
                  <span className={`badge-role role-${user.role.toLowerCase()}`}>{user.role}</span>
                  <span className="account-head-text">{roleSummary[user.role]}</span>
                </div>
                <NavLink to="/profile" className="account-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <IconUser size={15} />
                  Account settings
                </NavLink>
                <button type="button" className="account-item is-danger" role="menuitem" onClick={signOut}>
                  <IconLogout size={15} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {sidebarCollapsed && (
        <button
          type="button"
          className="sidebar-reopen"
          onClick={() => setSidebarCollapsed(false)}
          aria-label="Open sidebar"
          title="Open sidebar"
        >
          <IconChevron size={13} />
        </button>
      )}

      <div className="main">
        <main className="content">
          <Outlet />
        </main>
      </div>

      <SubtitlesPanel open={subtitlesOpen} onClose={() => setSubtitlesOpen(false)} />
      <PlayerBar
        subtitlesOpen={subtitlesOpen}
        onToggleSubtitles={() => setSubtitlesOpen((open) => !open)}
      />
    </div>
  );
}
