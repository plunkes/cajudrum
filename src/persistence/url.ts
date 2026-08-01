import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string';
import type { Song } from '../domain';
import { serializeSong, deserializeSong } from '../domain';

/**
 * URL-encoded sharing. The song is JSON-serialized, lz-string compressed to a
 * URL-safe token, and stored in the location hash as `#s=<token>`. The `s`
 * param is versioned implicitly via the song's schemaVersion, so old links keep
 * working through the migration hook.
 */

const PARAM = 's';

export function encodeSong(song: Song): string {
  return compressToEncodedURIComponent(serializeSong(song));
}

export function decodeSong(token: string): Song {
  const json = decompressFromEncodedURIComponent(token);
  if (!json) throw new Error('Share token is empty or corrupt');
  return deserializeSong(json);
}

/** Build a full shareable URL for the current page + song. */
export function buildShareUrl(song: Song, base = window.location.href): string {
  const url = new URL(base);
  url.hash = `${PARAM}=${encodeSong(song)}`;
  return url.toString();
}

/** Extract a song from a location hash, or null if none/invalid. */
export function readSongFromHash(hash = window.location.hash): Song | null {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!h) return null;
  const params = new URLSearchParams(h);
  const token = params.get(PARAM);
  if (!token) return null;
  return decodeSong(token);
}

/** Remove the share param from the address bar without a reload. */
export function clearHash(): void {
  const url = new URL(window.location.href);
  url.hash = '';
  window.history.replaceState(null, '', url.toString());
}
