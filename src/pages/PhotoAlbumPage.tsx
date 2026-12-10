import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type PhotoDraft } from '../api';
import { useAuth } from '../auth';
import { ActionMenu } from '../components/ActionMenu';
import { BackLink } from '../components/BackLink';
import { Cover } from '../components/Cover';
import { IconUpload } from '../components/Icons';
import { Modal } from '../components/Modal';
import { AlbumForm, PhotoForm } from '../components/PhotoForms';
import { PhotoLightbox } from '../components/PhotoLightbox';
import { formatDate } from '../lib/format';
import { localTimestamp, photoTitleFromFile, preparePhoto } from '../lib/images';
import type { Photo, PhotoAlbum } from '../types';

export function PhotoAlbumPage() {
  const { id } = useParams();
  const albumId = Number(id);
  const { token } = useAuth();
  const navigate = useNavigate();

  const [album, setAlbum] = useState<PhotoAlbum | null>(null);
  const [albums, setAlbums] = useState<PhotoAlbum[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState(false);
  const [deletingAlbum, setDeletingAlbum] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState<Photo | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [upload, setUpload] = useState<{
    total: number;
    done: number;
    progress: number;
    processing: boolean;
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const sortedPhotos = useMemo(
    () =>
      [...photos].sort((a, b) =>
        (b.takenAt ?? b.createdAt).localeCompare(a.takenAt ?? a.createdAt),
      ),
    [photos],
  );

  const load = useCallback(async () => {
    if (!token || !Number.isFinite(albumId)) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const [nextAlbum, nextAlbums, nextPhotos] = await Promise.all([
        api.getPhotoAlbum(token, albumId),
        api.getPhotoAlbums(token),
        api.getPhotos(token, albumId),
      ]);
      setAlbum(nextAlbum);
      setAlbums(nextAlbums);
      setPhotos(nextPhotos);
    } catch (cause) {
      setNotFound(true);
      setError(cause instanceof Error ? cause.message : 'Could not load the album.');
    } finally {
      setLoading(false);
    }
  }, [token, albumId]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveAlbum = async (draft: { title: string; description: string; coverUrl: string }) => {
    if (!token) throw new Error('You are not signed in.');
    await api.updatePhotoAlbum(token, albumId, draft);
    setEditingAlbum(false);
    await load();
  };

  const removeAlbum = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.deletePhotoAlbum(token, albumId);
      navigate('/photos', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the album.');
      setBusy(false);
    }
  };

  const savePhoto = async (patch: {
    title: string;
    description: string;
    albumId: number | null;
    takenAt: string;
  }) => {
    if (!token || !editingPhoto) throw new Error('You are not signed in.');
    const updated = await api.updatePhoto(token, editingPhoto.id, patch);
    setEditingPhoto(null);
    if (updated.albumId === albumId) {
      setPhotos((current) => current.map((photo) => (photo.id === updated.id ? updated : photo)));
    } else {
      setPhotos((current) => current.filter((photo) => photo.id !== updated.id));
      setViewer(null);
    }
    void load();
  };

  const removePhoto = async () => {
    if (!token || !deletingPhoto) return;
    setBusy(true);
    try {
      await api.deletePhoto(token, deletingPhoto.id);
      setPhotos((current) => current.filter((entry) => entry.id !== deletingPhoto.id));
      setDeletingPhoto(null);
      void load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the photo.');
    } finally {
      setBusy(false);
    }
  };

  const uploadFiles = async (files: FileList | null) => {
    if (!token || !album || !files || files.length === 0) return;
    const list = Array.from(files);
    setError(null);
    setUpload({ total: list.length, done: 0, progress: 0, processing: false });

    const failures: string[] = [];
    const created: Photo[] = [];
    for (const [index, file] of list.entries()) {
      try {
        const prepared = await preparePhoto(file);
        const asset = await api.uploadPhotoAsset(token, prepared.file, (fraction) => {
          setUpload({
            total: list.length,
            done: index,
            progress: (index + fraction) / list.length,
            processing: false,
          });
        });
        setUpload({
          total: list.length,
          done: index,
          progress: (index + 1) / list.length,
          processing: true,
        });
        const stamp = file.lastModified || Date.now();
        const draft: PhotoDraft = {
          albumId: album.id,
          title: photoTitleFromFile(file),
          description: '',
          imageKey: asset.key,
          imageUrl: asset.publicUrl,
          width: prepared.width,
          height: prepared.height,
          takenAt: localTimestamp(new Date(stamp)),
        };
        created.push(await api.createPhoto(token, draft));
        setUpload({
          total: list.length,
          done: index + 1,
          progress: (index + 1) / list.length,
          processing: false,
        });
      } catch (cause) {
        failures.push(`${file.name}: ${cause instanceof Error ? cause.message : 'upload failed'}`);
      }
    }

    setUpload(null);
    if (created.length > 0) {
      setPhotos((current) => [...created, ...current]);
      void load();
    }
    if (failures.length > 0) {
      setError(
        failures.length === list.length
          ? failures.join(' · ')
          : `Some photos were uploaded. ${failures.join(' · ')}`,
      );
    }
  };

  if (loading) return <p className="muted">Opening album…</p>;

  if (!album || notFound) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Not found</p>
        <h1 className="page-title">This album is not here</h1>
        <p className="muted">{error}</p>
        <Link className="btn" to="/photos">
          Back to photos
        </Link>
      </div>
    );
  }

  return (
    <>
      <BackLink to="/photos">All photos</BackLink>

      <div className="detail-head album-head">
        <Cover title={album.title} seed={`album-${album.id}`} size="lg" imageUrl={album.coverUrl} />
        <div className="detail-info">
          <p className="eyebrow">Album</p>
          <h1 className="detail-title">{album.title}</h1>
          {album.description && <p className="detail-desc">{album.description}</p>}
          <p className="detail-meta">
            {album.photoCount} {album.photoCount === 1 ? 'photo' : 'photos'}
            {album.createdAt ? ` · started ${formatDate(album.createdAt)}` : ''}
          </p>
          <div className="detail-actions">
            <button
              className="btn btn-primary"
              onClick={() => fileInput.current?.click()}
              disabled={Boolean(upload)}
            >
              <IconUpload size={15} />
              Upload here
            </button>
            <ActionMenu
              label={album.title}
              onEdit={() => setEditingAlbum(true)}
              onDelete={() => setDeletingAlbum(true)}
            />
          </div>
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          void uploadFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {upload && (
        <div className="card upload-status" role="status">
          <div className="upload-status-head">
            <span>
              {upload.processing
                ? `Processing ${Math.min(upload.done + 1, upload.total)} of ${upload.total}…`
                : `Uploading ${Math.min(upload.done + 1, upload.total)} of ${upload.total}…`}
            </span>
            <em>{Math.round(upload.progress * 100)}%</em>
          </div>
          <div className="upload-progress">
            <span style={{ width: `${Math.round(upload.progress * 100)}%` }} />
          </div>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <section className="section">
        {sortedPhotos.length === 0 ? (
          <div className="placeholder-panel">
            <p className="muted">This album is empty.</p>
            <button className="btn" onClick={() => fileInput.current?.click()}>
              Add the first photos
            </button>
          </div>
        ) : (
          <div className="photo-grid">
            {sortedPhotos.map((photo, index) => (
              <button
                type="button"
                className="photo-tile"
                key={photo.id}
                onClick={() => setViewer(index)}
                aria-label={`Open ${photo.title}`}
              >
                <img src={photo.thumbnailUrl ?? photo.imageUrl} alt={photo.title} loading="lazy" />
                <span className="photo-tile-caption">
                  <span>{photo.title}</span>
                  {photo.takenAt && <em>{photo.takenAt.slice(0, 10)}</em>}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {editingAlbum && (
        <AlbumForm initial={album} onClose={() => setEditingAlbum(false)} onSubmit={saveAlbum} />
      )}
      {editingPhoto && (
        <PhotoForm
          photo={editingPhoto}
          albums={albums}
          onClose={() => setEditingPhoto(null)}
          onRebuildThumbnail={async () => {
            if (!token || !editingPhoto) throw new Error('You are not signed in.');
            await api.rebuildPhotoThumbnail(token, editingPhoto.id);
            setEditingPhoto(null);
            void load();
          }}
          onSubmit={savePhoto}
        />
      )}

      {viewer !== null && sortedPhotos.length > 0 && (
        <PhotoLightbox
          photos={sortedPhotos}
          startIndex={viewer}
          onClose={() => setViewer(null)}
          onEdit={(photo) => {
            setViewer(null);
            setEditingPhoto(photo);
          }}
          onDelete={(photo) => {
            setViewer(null);
            setDeletingPhoto(photo);
          }}
        />
      )}

      {deletingPhoto && (
        <Modal
          title={`Delete “${deletingPhoto.title}”?`}
          eyebrow="Photo"
          onClose={() => setDeletingPhoto(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removePhoto()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete photo'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingPhoto(null)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">The photo and its thumbnail are removed from storage.</p>
        </Modal>
      )}

      {deletingAlbum && (
        <Modal
          title={`Delete “${album.title}”?`}
          eyebrow="Album"
          onClose={() => setDeletingAlbum(false)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeAlbum()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete album'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingAlbum(false)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">The photos stay in the library — only the album is removed.</p>
        </Modal>
      )}
    </>
  );
}
