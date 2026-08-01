import { assetUrl } from './manifest';

/**
 * In-memory cache of decoded AudioBuffers keyed by manifest file path.
 *
 * Decode/load failures are tolerated: a failed file is remembered as `missing`
 * so we never retry in a hot loop and the UI can show a "missing sample" hint.
 * The app stays usable — that sound is simply silent.
 */

export type SampleState =
  | { status: 'loading' }
  | { status: 'ready'; buffer: AudioBuffer }
  | { status: 'missing'; error: string };

export class SampleCache {
  private readonly map = new Map<string, SampleState>();
  private readonly inflight = new Map<string, Promise<void>>();

  constructor(private readonly ctx: AudioContext) {}

  /** Decoded buffer if ready, else null (loading or missing). */
  get(file: string): AudioBuffer | null {
    const s = this.map.get(file);
    return s && s.status === 'ready' ? s.buffer : null;
  }

  state(file: string): SampleState | undefined {
    return this.map.get(file);
  }

  isMissing(file: string): boolean {
    return this.map.get(file)?.status === 'missing';
  }

  /** Load + decode a single file. Idempotent; never rejects. */
  async load(file: string): Promise<void> {
    const existing = this.map.get(file);
    if (existing && existing.status !== 'loading') return;
    const running = this.inflight.get(file);
    if (running) return running;

    this.map.set(file, { status: 'loading' });
    const p = this.fetchAndDecode(file)
      .then((buffer) => {
        this.map.set(file, { status: 'ready', buffer });
      })
      .catch((err: unknown) => {
        const error = err instanceof Error ? err.message : String(err);
        console.warn(`[cajudrum] sample failed: ${file} — ${error}`);
        this.map.set(file, { status: 'missing', error });
      })
      .finally(() => {
        this.inflight.delete(file);
      });
    this.inflight.set(file, p);
    return p;
  }

  /** Load many files, resolving once all settle (failures included). */
  async loadAll(files: string[]): Promise<void> {
    await Promise.all(files.map((f) => this.load(f)));
  }

  private async fetchAndDecode(file: string): Promise<AudioBuffer> {
    const res = await fetch(assetUrl(file));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0) throw new Error('empty file');
    // decodeAudioData copies the buffer; ok to pass through.
    return await this.ctx.decodeAudioData(bytes);
  }
}
