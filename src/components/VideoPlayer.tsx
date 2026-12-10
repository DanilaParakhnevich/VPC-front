import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import type { SubtitleTrack, Voiceover } from '../types';
import type { VideoStreamUrls } from '../api';

interface VideoPlayerProps {
  stream: VideoStreamUrls;
  poster?: string;
  voiceoverId: number | null;
  voiceovers: Voiceover[];
}

function pickAudioTrack(hls: Hls, voiceover: Voiceover | undefined): number {
  if (!voiceover) return hls.audioTracks.length > 0 ? 0 : -1;
  const tracks = hls.audioTracks;
  const byName = tracks.findIndex(
    (track) => track.name?.toLowerCase() === voiceover.name.toLowerCase(),
  );
  if (byName >= 0) return byName;
  if (voiceover.language) {
    const byLanguage = tracks.findIndex(
      (track) => (track.lang ?? '').toLowerCase() === voiceover.language?.toLowerCase(),
    );
    if (byLanguage >= 0) return byLanguage;
  }
  return -1;
}

function subtitleTracks(stream: VideoStreamUrls): SubtitleTrack[] {
  if (stream.subtitles.length > 0) return stream.subtitles;
  if (stream.subtitlesUrl) {
    return [{ id: 0, name: 'Subtitles', language: null, url: stream.subtitlesUrl }];
  }
  return [];
}

export function VideoPlayer({ stream, poster, voiceoverId, voiceovers }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const voiceoverRef = useRef<Voiceover | undefined>(undefined);
  const [hlsFailed, setHlsFailed] = useState(false);

  const masterUrl = stream.masterUrl;
  const legacySource = stream.videoUrl ?? stream.mediaUrl;
  const tracks = subtitleTracks(stream);
  voiceoverRef.current = voiceovers.find((voiceover) => voiceover.id === voiceoverId);

  useEffect(() => {
    setHlsFailed(false);
    const video = videoRef.current;
    if (!video || !masterUrl) return;

    if (!Hls.isSupported()) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = masterUrl;
        return () => {
          video.removeAttribute('src');
          video.load();
        };
      }
      setHlsFailed(true);
      return;
    }

    const hls = new Hls();
    hlsRef.current = hls;

    const selectTrack = () => {
      const index = pickAudioTrack(hls, voiceoverRef.current);
      if (index >= 0) hls.audioTrack = index;
    };

    hls.on(Hls.Events.MANIFEST_PARSED, selectTrack);
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, selectTrack);
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        hls.recoverMediaError();
        return;
      }
      setHlsFailed(true);
    });

    hls.loadSource(masterUrl);
    hls.attachMedia(video);

    return () => {
      hls.destroy();
      if (hlsRef.current === hls) hlsRef.current = null;
    };
  }, [masterUrl]);

  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls || hls.audioTracks.length === 0) return;
    const index = pickAudioTrack(hls, voiceoverRef.current);
    if (index >= 0) hls.audioTrack = index;
  }, [voiceoverId, voiceovers, masterUrl]);

  const useLegacySource = !masterUrl || hlsFailed;

  return (
    <>
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        poster={poster || undefined}
        src={useLegacySource ? legacySource ?? undefined : undefined}
      >
        {tracks.map((track) => (
          <track
            key={`${track.id}-${track.url}`}
            kind="subtitles"
            src={track.url}
            label={track.name}
            srcLang={track.language || 'und'}
            default={tracks.length === 1}
          />
        ))}
      </video>
      {masterUrl && hlsFailed && !legacySource && (
        <div className="watch-overlay">
          <p className="form-error">The HLS stream could not be loaded.</p>
        </div>
      )}
    </>
  );
}
