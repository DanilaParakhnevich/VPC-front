import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type PhotoDraft } from '../api';
import { useAuth } from '../auth';
import { ActionMenu } from '../components/ActionMenu';
import { Cover } from '../components/Cover';
import { IconPlus, IconUpload } from '../components/Icons';
import { Modal } from '../components/Modal';
import { PageHead } from '../components/PageHead';
import { AlbumForm, PhotoForm } from '../components/PhotoForms';
import { PhotoLightbox } from '../components/PhotoLightbox';
import { formatDate } from '../lib/format';
import { localTimestamp, photoTitleFromFile, preparePhoto } from '../lib/images';
import type { Photo, PhotoAlbum } from '../types';

export function PhotosPage() {
  const { token } = useAuth();
  const [albums, setAlbums] = useState<PhotoAlbum[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<PhotoAlbum | null>(null);
  const [deletingAlbum, setDeletingAlbum] = useState<PhotoAlbum | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState<Photo | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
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
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [nextAlbums, nextPhotos] = await Promise.all([
        api.getPhotoAlbums(token),
        api.getPhotos(token),
      ]);
      setAlbums(nextAlbums);
      setPhotos(nextPhotos);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the photo library.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveAlbum = async (draft: { title: string; description: string; coverUrl: string }) => {
    if (!token) throw new Error('You are not signed in.');
    if (editingAlbum) await api.updatePhotoAlbum(token, editingAlbum.id, draft);
    else await api.createPhotoAlbum(token, draft);
    setCreatingAlbum(false);
    setEditingAlbum(null);
    await load();
  };

  const removeAlbum = async () => {
    if (!token || !deletingAlbum) return;
    setBusy(true);
    try {
      await api.deletePhotoAlbum(token, deletingAlbum.id);
      setDeletingAlbum(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the album.');
    } finally {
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
    setPhotos((current) => current.map((photo) => (photo.id === updated.id ? updated : photo)));
    setEditingPhoto(null);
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
    if (!token || !files || files.length === 0) return;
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
          albumId: null,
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

  return (
    <>
      <PageHead eyebrow="Visual library" title="Photos">
        <button className="btn btn-primary" onClick={() => fileInput.current?.click()} disabled={Boolean(upload)}>
          <IconUpload size={15} />
          Upload photos
        </button>
        <button className="btn" onClick={() => setCreatingAlbum(true)}>
          <IconPlus size={15} />
          New album
        </button>
      </PageHead>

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

      {loading && photos.length === 0 && albums.length === 0 && <p className="muted">Opening the library…</p>}

      {!loading && albums.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Albums</h2>
            <span className="section-meta">
              {albums.length} {albums.length === 1 ? 'album' : 'albums'}
            </span>
          </div>
          <div className="grid albums-grid">
            {albums.map((album) => (
              <div className="album-card" key={album.id}>
                <Link className="album-link" to={`/photos/albums/${album.id}`}>
                  <div className="album-art">
                    <Cover
                      title={album.title}
                      seed={`album-${album.id}`}
                      size="fluid"
                      imageUrl={album.coverUrl}
                    />
                  </div>
                  <p className="poster-name">{album.title}</p>
                  <p className="poster-meta">
                    {album.photoCount} {album.photoCount === 1 ? 'photo' : 'photos'}
                    {album.updatedAt ? ` · ${formatDate(album.updatedAt)}` : ''}
                  </p>
                </Link>
                <div className="album-menu">
                  <ActionMenu
                    label={album.title}
                    onEdit={() => setEditingAlbum(album)}
                    onDelete={() => setDeletingAlbum(album)}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">All photos</h2>
          <span className="section-meta">
            {sortedPhotos.length} {sortedPhotos.length === 1 ? 'photo' : 'photos'}
          </span>
        </div>
        {!loading && sortedPhotos.length === 0 ? (
          <div className="placeholder-panel">
            <p className="muted">Nothing in the library yet.</p>
            <button className="btn" onClick={() => fileInput.current?.click()}>
              Upload the first photos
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

      {creatingAlbum && (
        <AlbumForm onClose={() => setCreatingAlbum(false)} onSubmit={saveAlbum} />
      )}
      {editingAlbum && (
        <AlbumForm initial={editingAlbum} onClose={() => setEditingAlbum(null)} onSubmit={saveAlbum} />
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
          title={`Delete “${deletingAlbum.title}”?`}
          eyebrow="Album"
          onClose={() => setDeletingAlbum(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeAlbum()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete album'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingAlbum(null)} disabled={busy}>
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
