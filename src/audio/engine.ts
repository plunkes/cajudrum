import type { Song } from '../domain';
import type { Manifest } from '../library';
import { SampleCache, findPack, packFiles } from '../library';
import { compileSong, type CompiledSong, type NoteEvent } from './events';

/**
 * Look-ahead scheduler audio engine.
 *
 * A periodic timer (LOOKAHEAD_INTERVAL) schedules every note event that falls
 * within the next SCHEDULE_AHEAD window against AudioContext.currentTime. Note
 * timing therefore rides the sample clock, not setTimeout — jitter-free even
 * when the tab is throttled.
 *
 * Signal path per note: AudioBufferSourceNode -> per-note GainNode -> master ->
 * destination. Decoded buffers are reused from the SampleCache.
 */

const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;

export interface PlayheadInfo {
  /** True while playing. */
  playing: boolean;
  /** Seconds into the current loop cycle. */
  positionTime: number;
  /** Fraction 0..1 through the loop. */
  fraction: number;
  arrangementIndex: number;
  beatInSection: number;
  step: number;
  /** Steps in the current beat. */
  count: number;
  /** Start time / duration of the current slot (for sub-step interpolation). */
  slotTime: number;
  slotDuration: number;
  /** Global step-slot index, or -1. */
  slotIndex: number;
}

export class AudioEngine {
  readonly ctx: AudioContext;
  readonly master: GainNode;
  readonly cache: SampleCache;

  private manifest: Manifest | null = null;
  private compiled: CompiledSong | null = null;

  private playing = false;
  private loopEnabled = true;

  /** ctx time at which position 0 of cycle 0 occurs. */
  private originTime = 0;
  /** Scheduling cursor: which loop cycle and which event within it. */
  private cursorCycle = 0;
  private cursorEvent = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 1;
    this.master.connect(this.ctx.destination);
    this.cache = new SampleCache(this.ctx);
  }

  /** Resume the context (call from a user gesture) and decode the active pack. */
  async unlock(song: Song): Promise<void> {
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    await this.preloadForSong(song);
  }

  setManifest(manifest: Manifest): void {
    this.manifest = manifest;
  }

  async preloadForSong(song: Song): Promise<void> {
    if (!this.manifest) return;
    const pack = findPack(this.manifest, song.packId);
    if (!pack) return;
    await this.cache.loadAll(packFiles(pack));
  }

  get masterVolume(): number {
    return this.master.gain.value;
  }

  setMasterVolume(v: number): void {
    this.master.gain.setValueAtTime(Math.max(0, v), this.ctx.currentTime);
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get loop(): boolean {
    return this.loopEnabled;
  }

  setLoop(on: boolean): void {
    this.loopEnabled = on;
  }

  /**
   * Install/replace the song. If playing, recompile and re-sync the scheduling
   * cursor to "now" so tempo/volume/note edits take effect live without a
   * restart. Already-scheduled events in the current window still fire.
   */
  setSong(song: Song): void {
    const wasPlaying = this.playing;
    const now = this.ctx.currentTime;
    this.compiled = compileSong(song, this.manifest);
    if (wasPlaying) this.resyncCursor(now);
  }

  start(song?: Song): void {
    if (song) this.compiled = compileSong(song, this.manifest);
    if (!this.compiled) return;
    if (this.playing) return;
    this.playing = true;
    this.originTime = this.ctx.currentTime + 0.06; // small primer offset
    this.cursorCycle = 0;
    this.cursorEvent = 0;
    this.timerId = setInterval(() => this.tick(), LOOKAHEAD_INTERVAL_MS);
    this.tick();
  }

  stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  toggle(song?: Song): void {
    if (this.playing) this.stop();
    else this.start(song);
  }

  /** Re-point the cursor at the first event whose absolute time is >= now. */
  private resyncCursor(now: number): void {
    if (!this.compiled || this.compiled.totalDuration <= 0) return;
    const { totalDuration, events } = this.compiled;
    const elapsed = now - this.originTime;
    const cycle = Math.max(0, Math.floor(elapsed / totalDuration));
    const intoCycle = elapsed - cycle * totalDuration;
    let i = 0;
    while (i < events.length && events[i].time < intoCycle) i += 1;
    this.cursorCycle = cycle;
    this.cursorEvent = i;
  }

  private tick(): void {
    if (!this.playing || !this.compiled) return;
    const { events, totalDuration } = this.compiled;
    if (totalDuration <= 0) return;
    const now = this.ctx.currentTime;
    const horizon = now + SCHEDULE_AHEAD_S;

    // Guard against runaway loops on pathological data.
    let safety = 10000;
    while (safety-- > 0) {
      if (this.cursorEvent >= events.length) {
        // Finished scheduling this cycle.
        if (this.loopEnabled) {
          this.cursorCycle += 1;
          this.cursorEvent = 0;
          continue;
        }
        // Non-looping: stop once the final cycle has fully elapsed.
        const cycleEnd = this.originTime + (this.cursorCycle + 1) * totalDuration;
        if (now >= cycleEnd) this.stop();
        break;
      }
      const ev = events[this.cursorEvent];
      const absTime = this.originTime + this.cursorCycle * totalDuration + ev.time;
      if (absTime >= horizon) break;
      if (absTime >= now - 0.02) this.scheduleEvent(ev, absTime);
      this.cursorEvent += 1;
    }
  }

  private scheduleEvent(ev: NoteEvent, when: number): void {
    const buffer = this.cache.get(ev.file);
    if (!buffer) return; // still loading or missing — silent
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = ev.gain;
    src.connect(gain).connect(this.master);
    src.start(when);
  }

  /** Current playhead, mapped through the active timeline. */
  getPlayhead(): PlayheadInfo {
    const empty: PlayheadInfo = {
      playing: this.playing,
      positionTime: 0,
      fraction: 0,
      arrangementIndex: 0,
      beatInSection: 0,
      step: 0,
      count: 1,
      slotTime: 0,
      slotDuration: 0,
      slotIndex: -1,
    };
    if (!this.compiled || this.compiled.totalDuration <= 0) return empty;
    const { totalDuration, timeline } = this.compiled;
    const elapsed = Math.max(0, this.ctx.currentTime - this.originTime);
    const positionTime = elapsed % totalDuration;

    // Find the slot whose [time, time+duration) contains positionTime.
    const slots = timeline.slots;
    let slotIndex = -1;
    // Linear-with-hint scan is fine (slots are small); binary search optional.
    for (let i = 0; i < slots.length; i += 1) {
      if (positionTime >= slots[i].time) slotIndex = i;
      else break;
    }
    const slot = slotIndex >= 0 ? slots[slotIndex] : slots[0];
    return {
      playing: this.playing,
      positionTime,
      fraction: positionTime / totalDuration,
      arrangementIndex: slot.arrangementIndex,
      beatInSection: slot.beatInSection,
      step: slot.step,
      count: slot.count,
      slotTime: slot.time,
      slotDuration: slot.duration,
      slotIndex,
    };
  }

  /** Fire a single sample once (for note-add audition / preview). */
  previewFile(file: string, gain = 1): void {
    const buffer = this.cache.get(file);
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start();
  }

  dispose(): void {
    this.stop();
    void this.ctx.close();
  }
}
