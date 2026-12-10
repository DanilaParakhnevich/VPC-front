export interface ParsedVideoName {
  title: string;
  year: number | null;
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  isEpisode: boolean;
}

const SEASON_EPISODE = /\bS(\d{1,2})[\s._-]*E(?:P)?(\d{1,3})\b/i;
const ALT_SEASON_EPISODE = /\b(\d{1,2})x(\d{2,3})\b/;
const YEAR = /\b((?:19|20)\d{2})\b/;
const QUALITY =
  /\b(2160p|1440p|1080p|720p|480p|360p|4k|uhd|hdr10\+?|hdr|dolby\s?vision|dv|remux|blu-?ray|bluray|brrip|bdrip|web-?dl|web-?rip|webrip|hdtv|hdrip|dvdrip|dvd|x264|x265|h\.?264|h\.?265|hevc|av1|aac\d?|ac3|eac3|ddp?\d?|dts(?:-hd)?|truehd|atmos|10bit|8bit|proper|repack|extended|unrated|multi|subs?)\b/i;

function cleanup(value: string): string {
  return value
    .replace(/\[[^\]]*]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[._]+/g, ' ')
    .replace(/\s*[-–—]+\s*$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '')
    .trim();
}

function cutIndex(text: string, ...matches: (RegExpMatchArray | null)[]): number {
  let cut = text.length;
  for (const match of matches) {
    if (match && match.index !== undefined && match.index > 0) {
      cut = Math.min(cut, match.index);
    }
  }
  return cut;
}

/**
 * Best-effort release-name parser for torrents: "Movie.2014.1080p.BluRay" and
 * "Show.S02E05.720p" become editable form defaults, never a final answer.
 */
export function parseVideoName(raw: string): ParsedVideoName {
  const name = raw
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const seasonMatch = name.match(SEASON_EPISODE) ?? name.match(ALT_SEASON_EPISODE);
  const qualityMatch = name.match(QUALITY);
  const yearMatch = name.match(YEAR);
  const year = yearMatch ? Number(yearMatch[1]) : null;
  const season = seasonMatch ? Number(seasonMatch[1]) : null;
  const episode = seasonMatch ? Number(seasonMatch[2]) : null;

  const cut = cutIndex(name, seasonMatch, yearMatch, qualityMatch);
  const title = cleanup(name.slice(0, cut)) || cleanup(name) || 'Untitled';

  let episodeTitle: string | null = null;
  if (seasonMatch && seasonMatch.index !== undefined) {
    const afterSeason = seasonMatch.index + seasonMatch[0].length;
    const tailEnd = qualityMatch && qualityMatch.index !== undefined && qualityMatch.index > afterSeason
      ? qualityMatch.index
      : name.length;
    episodeTitle = cleanup(name.slice(afterSeason, tailEnd)) || null;
  }

  return {
    title,
    year,
    season,
    episode,
    episodeTitle,
    isEpisode: season !== null && episode !== null,
  };
}
