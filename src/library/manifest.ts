/**
 * Drum-pack manifest: packs -> instruments -> timbres, each timbre pointing at
 * an audio file. Loaded from public/sounds/packs.json. Adding a sound or an
 * instrument is a manifest edit + a file drop — no code changes.
 */

export interface TimbreDef {
  id: string;
  name: string;
  file: string;
}

export interface InstrumentDef {
  id: string;
  name: string;
  defaultTimbre: string;
  timbres: TimbreDef[];
}

export interface PackDef {
  id: string;
  name: string;
  instruments: InstrumentDef[];
}

export interface Manifest {
  packs: PackDef[];
}

const BASE = import.meta.env.BASE_URL ?? '/';

/** Absolute (base-aware) URL for a manifest file path. */
export function assetUrl(file: string): string {
  return `${BASE}${file.replace(/^\//, '')}`;
}

export async function loadManifest(
  url = assetUrl('sounds/packs.json'),
): Promise<Manifest> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load manifest (${res.status})`);
  const data = (await res.json()) as Manifest;
  if (!data || !Array.isArray(data.packs)) {
    throw new Error('Manifest is missing a "packs" array');
  }
  return data;
}

export function findPack(manifest: Manifest, packId: string): PackDef | undefined {
  return manifest.packs.find((p) => p.id === packId);
}

export function findInstrument(
  pack: PackDef | undefined,
  instrumentId: string,
): InstrumentDef | undefined {
  return pack?.instruments.find((i) => i.id === instrumentId);
}

/** Resolve a note's timbre, falling back to the instrument default. */
export function resolveTimbre(
  instrument: InstrumentDef | undefined,
  timbreId: string | undefined,
): TimbreDef | undefined {
  if (!instrument) return undefined;
  const want = timbreId ?? instrument.defaultTimbre;
  return (
    instrument.timbres.find((t) => t.id === want) ?? instrument.timbres[0]
  );
}

/** Every distinct file referenced by a pack (for preloading). */
export function packFiles(pack: PackDef): string[] {
  const files = new Set<string>();
  for (const inst of pack.instruments) {
    for (const t of inst.timbres) files.add(t.file);
  }
  return [...files];
}
