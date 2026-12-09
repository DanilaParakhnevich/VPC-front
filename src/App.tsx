import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { Layout } from './components/Layout';
import { LibraryProvider } from './library';
import { readSection, sectionHome } from './lib/navigation';
import { PlayerProvider } from './player';
import { AlbumPage } from './pages/AlbumPage';
import { AlbumsPage } from './pages/AlbumsPage';
import { ArtistPage } from './pages/ArtistPage';
import { ArtistsPage } from './pages/ArtistsPage';
import { AuthPage } from './pages/AuthPage';
import { GenresPage } from './pages/GenresPage';
import { ManagePage } from './pages/ManagePage';
import { PlaylistPage } from './pages/PlaylistPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { ProfilePage } from './pages/ProfilePage';
import { PhotosPage, VideosPage } from './pages/SectionPage';
import { TracksPage } from './pages/TracksPage';
import { UsersPage } from './pages/UsersPage';
import type { Role } from './types';

function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={sectionHome(readSection(), user?.role ?? 'USER')} replace />;
}

function ProtectedLayout() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <div className="boot">
        <span className="boot-disc" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <LibraryProvider>
      <PlayerProvider>
        <Layout />
      </PlayerProvider>
    </LibraryProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route element={<ProtectedLayout />}>
            <Route index element={<HomeRedirect />} />
            <Route path="tracks" element={<TracksPage />} />
            <Route path="albums" element={<AlbumsPage />} />
            <Route path="albums/:id" element={<AlbumPage />} />
            <Route path="artists" element={<ArtistsPage />} />
            <Route path="artists/:id" element={<ArtistPage />} />
            <Route path="genres" element={<GenresPage />} />
            <Route path="photos" element={<PhotosPage />} />
            <Route path="videos" element={<VideosPage />} />
            <Route path="playlists" element={<PlaylistsPage />} />
            <Route path="playlists/:id" element={<PlaylistPage />} />
            <Route
              path="manage"
              element={
                <RequireRole roles={['MODERATOR', 'ADMIN']}>
                  <ManagePage />
                </RequireRole>
              }
            />
            <Route
              path="users"
              element={
                <RequireRole roles={['ADMIN']}>
                  <UsersPage />
                </RequireRole>
              }
            />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
