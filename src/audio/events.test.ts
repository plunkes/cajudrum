import { describe, it, expect } from 'vitest';
import { compileSong } from './events';
import { createSection, createTrack, createNote } from '../domain';
import type { Song } from '../domain';
import type { Manifest } from '../library';

const manifest: Manifest = {
  packs: [
    {
      id: 'default',
      name: 'Bateria',
      instruments: [
        {
          id: 'surdo',
          name: 'Surdo',
          defaultTimbre: 'open',
          timbres: [{ id: 'open', name: 'Open', file: 'sounds/default/surdo/open.wav' }],
        },
      ],
    },
  ],
};

function songWith(trackVolume: number): Song {
  const track = createTrack('surdo', [
    createNote(0, 0, { volume: 0.5 }),
    createNote(0, 1, { volume: 1 }),
  ]);
  track.volume = trackVolume;
  const section = createSection('A', 1, 1, { type: 'straight', count: 2 }, [track]);
  return {
    schemaVersion: 1,
    title: 't',
    packId: 'default',
    timeSignature: { beatsPerBar: 1, beatUnit: 4 },
    arrangement: [section.id],
    sections: [section],
    tempoChanges: [{ position: { arrangementIndex: 0, beat: 0, step: 0 }, bpm: 120 }],
  };
}

describe('compileSong gain baking (worked example)', () => {
  const { events } = compileSong(songWith(0.5), manifest);

  it('emits one event per note, time-sorted', () => {
    expect(events.length).toBe(2);
    expect(events[0].time).toBeLessThanOrEqual(events[1].time);
  });

  it('note volume 0.5 * track 0.5 = 0.25', () => {
    expect(events[0].gain).toBe(0.25);
  });

  it('note volume 1 * track 0.5 = 0.5', () => {
    expect(events[1].gain).toBe(0.5);
  });
});

describe('compileSong drops muted tracks', () => {
  it('produces no events when the track is muted', () => {
    const song = songWith(0.5);
    song.sections[0].tracks[0].muted = true;
    expect(compileSong(song, manifest).events.length).toBe(0);
  });
});
