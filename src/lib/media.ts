const VIDEO_SOURCE = /\.(mp4|webm)(?:[?#].*)?$/i;

export function isVideoSource(value: string | null | undefined): boolean {
  return typeof value === 'string' && VIDEO_SOURCE.test(value);
}
