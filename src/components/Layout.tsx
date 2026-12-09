import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useLibrary } from '../library';
import { Cover } from './Cover';
import { PlayerBar } from './PlayerBar';
import { Select } from './Select';
import { SubtitlesPanel } from './SubtitlesPanel';
import {
  IconChevron,
  IconDisc,
  IconLayers,
  IconLogout,
  IconMusic,
  IconPhoto,
  IconShield,
  IconSidebar,
  IconTag,
  IconUser,
  IconUsers,
  IconVideo,
} from './Icons';

type Section = 'music' | 'photos' | 'videos' | 'moderating';

interface NavItem {
  to: string;
  label: string;
  icon: typeof IconMusic;
  end: boolean;
  count?: number;
}

const sections: Array<{ value: Section; label: string; to: string; icon: typeof IconMusic }> = [
  { value: 'music', label: 'Music', to: '/playlists', icon: IconMusic },
  { value: 'photos', label: 'Photos', to: '/photos', icon: IconPhoto },
  { value: 'videos', label: 'Video', to: '/videos', icon: IconVideo },
  { value: 'moderating', label: 'Moderating', to: '/manage', icon: IconShield },
];

const musicNav: NavItem[] = [
  { to: '/tracks', label: 'Tracks', icon: IconMusic, end: true },
  { to: '/albums', label: 'Albums', icon: IconDisc, end: false },
  { to: '/artists', label: 'Artists', icon: IconUsers, end: false },
  { to: '/genres', label: 'Genres', icon: IconTag, end: false },
  { to: '/playlists', label: 'Playlists', icon: IconLayers, end: true },
];

const roleSummary = {
  USER: 'Listener · playlists',
  MODERATOR: 'Catalog editor',
  ADMIN: 'Full access',
} as const;

export function Layout() {
  const { user, logout } = useAuth();
  const { tracks, collections, bands, genres, playlists } = useLibrary();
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

  const section: Section =
    location.pathname.startsWith('/manage') || location.pathname.startsWith('/users')
      ? 'moderating'
      : location.pathname.startsWith('/photos')
        ? 'photos'
        : location.pathname.startsWith('/videos')
          ? 'videos'
          : 'music';

  const currentSection = sections.find((entry) => entry.value === section) ?? sections[0];
  const SectionIcon = currentSection.icon;
  const availableSections = sections.filter(
    (entry) => entry.value !== 'moderating' || user?.role !== 'USER',
  );
  const navItems: NavItem[] =
    section === 'music'
      ? musicNav.map((item) => ({
          ...item,
          count: {
            '/tracks': tracks.length,
            '/albums': collections.length,
            '/artists': bands.length,
            '/genres': genres.length,
            '/playlists': playlists.length,
          }[item.to],
        }))
      : section === 'moderating'
        ? [
            { to: '/manage', label: 'Catalog', icon: IconShield, end: false },
            ...(user?.role === 'ADMIN'
              ? [{ to: '/users', label: 'Users', icon: IconUsers, end: false }]
              : []),
          ]
        : [];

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
    try {
      localStorage.setItem('vpc-section', section);
    } catch {
      // storage may be unavailable; navigation still works
    }
  }, [section]);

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

          <Select
            className="section-switch"
            align="end"
            value={section}
            ariaLabel="Switch section"
            leading={<SectionIcon size={15} />}
            options={availableSections.map((entry) => ({ value: entry.value, label: entry.label }))}
            onChange={(next) => {
              const target = sections.find((entry) => entry.value === next);
              if (target) navigate(target.to);
            }}
          />
        </div>

        <nav className="nav" aria-label={`${currentSection.label} navigation`}>
          {navItems.map(({ to, label, icon: Icon, end, count }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
              <Icon />
              <span>{label}</span>
              {count !== undefined && <span className="nav-count">{count}</span>}
            </NavLink>
          ))}
          {section === 'music' && playlists.length > 0 && (
            <div className="nav-playlists">
              {playlists.map((playlist) => (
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
          )}
        </nav>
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
