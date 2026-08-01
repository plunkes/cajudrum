import { describe, it, expect } from 'vitest';
import { serializeSong, deserializeSong, migrate, SongParseError } from './serialization';
import { createDefaultSong } from './song';

describe('serialization round-trip', () => {
  it('song -> string -> song is equal', () => {
    const song = createDefaultSong();
    const restored = deserializeSong(serializeSong(song));
    expect(restored).toEqual(song);
  });

  it('is idempotent across a second round-trip', () => {
    const once = deserializeSong(serializeSong(createDefaultSong()));
    const twice = deserializeSong(serializeSong(once));
    expect(twice).toEqual(once);
  });
});

describe('migrate', () => {
  it('treats an unversioned payload as v1', () => {
    const song = createDefaultSong();
    const raw = JSON.parse(serializeSong(song)) as Record<string, unknown>;
    delete raw.schemaVersion;
    const migrated = migrate(raw);
    expect(migrated.schemaVersion).toBe(song.schemaVersion);
  });

  it('rejects songs from a newer schema', () => {
    const raw = JSON.parse(serializeSong(createDefaultSong())) as Record<string, unknown>;
    raw.schemaVersion = 9999;
    expect(() => migrate(raw)).toThrow(SongParseError);
  });

  it('rejects malformed input', () => {
    expect(() => deserializeSong('not json')).toThrow(SongParseError);
    expect(() => migrate({})).toThrow(SongParseError);
  });
});
