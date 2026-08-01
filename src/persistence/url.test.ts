import { describe, it, expect } from 'vitest';
import { encodeSong, decodeSong, buildShareUrl, readSongFromHash } from './url';
import { createDefaultSong } from '../domain';

describe('URL share round-trip', () => {
  it('song -> token -> song is identical', () => {
    const song = createDefaultSong();
    expect(decodeSong(encodeSong(song))).toEqual(song);
  });

  it('reconstructs the song from a full share URL hash', () => {
    const song = createDefaultSong();
    const url = buildShareUrl(song, 'https://cajudrum.example/app');
    const hash = new URL(url).hash;
    expect(readSongFromHash(hash)).toEqual(song);
  });

  it('returns null for an empty or param-less hash', () => {
    expect(readSongFromHash('')).toBeNull();
    expect(readSongFromHash('#')).toBeNull();
    expect(readSongFromHash('#other=1')).toBeNull();
  });

  it('throws on a corrupt token', () => {
    expect(() => decodeSong('!!!not-lz!!!')).toThrow();
  });
});
