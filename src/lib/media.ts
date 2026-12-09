const VIDEO_SOURCE = /\.(mp4|webm)(?:[?#].*)?$/i;

export function isVideoSource(value: string | null | undefined): boolean {
  return typeof value === 'string' && VIDEO_SOURCE.test(value);
}

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || /\.(mp4|webm)$/i.test(file.name);
}

export function probeMediaDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const element = isVideoFile(file) ? document.createElement('video') : document.createElement('audio');
    element.preload = 'metadata';
    const settle = (seconds: number | null) => {
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    element.onloadedmetadata = () =>
      settle(Number.isFinite(element.duration) && element.duration > 0 ? Math.round(element.duration) : null);
    element.onerror = () => settle(null);
    element.src = url;
  });
}
