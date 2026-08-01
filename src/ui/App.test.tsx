import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AppProvider } from '../app/AppProvider';
import { App } from './App';

/** Minimal Web Audio + fetch mocks so the app renders under jsdom. */
class FakeParam {
  value = 1;
  setValueAtTime(v: number) {
    this.value = v;
  }
}
class FakeNode {
  gain = new FakeParam();
  connect(n: unknown) {
    return n as FakeNode;
  }
  start() {}
}
class FakeAudioContext {
  state = 'suspended';
  currentTime = 0;
  destination = new FakeNode();
  createGain() {
    return new FakeNode();
  }
  createBufferSource() {
    return new FakeNode();
  }
  async resume() {
    this.state = 'running';
  }
  async decodeAudioData() {
    return {} as AudioBuffer;
  }
  async close() {}
}

const manifest = {
  packs: [
    {
      id: 'default',
      name: 'Bateria',
      instruments: [
        {
          id: 'surdo2',
          name: 'Surdo 2 (mid)',
          defaultTimbre: 'open',
          timbres: [{ id: 'open', name: 'Open', file: 'sounds/default/surdo2/open.wav' }],
        },
        {
          id: 'caixa',
          name: 'Caixa',
          defaultTimbre: 'hit',
          timbres: [{ id: 'hit', name: 'Hit', file: 'sounds/default/caixa/hit.wav' }],
        },
        { id: 'tamborim', name: 'Tamborim', defaultTimbre: 'hit', timbres: [{ id: 'hit', name: 'Hit', file: 'x.wav' }] },
        { id: 'agogo', name: 'Agogô', defaultTimbre: 'high', timbres: [{ id: 'high', name: 'H', file: 'x.wav' }, { id: 'low', name: 'L', file: 'y.wav' }] },
        { id: 'chocalho', name: 'Chocalho', defaultTimbre: 'shake', timbres: [{ id: 'shake', name: 'S', file: 'x.wav' }] },
      ],
    },
  ],
};

beforeEach(() => {
  globalThis.localStorage?.clear?.();
  if (typeof window !== 'undefined') window.location.hash = '';
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (String(url).includes('packs.json')) {
        return { ok: true, json: async () => manifest } as Response;
      }
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as unknown as Response;
    }),
  );
});

describe('App smoke', () => {
  it('boots with the default song and renders transport + tracks', async () => {
    render(
      <AppProvider>
        <App />
      </AppProvider>,
    );
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
    // Track names come from the manifest once loaded.
    await waitFor(() => expect(screen.getByDisplayValue('Caixa')).toBeInTheDocument());
    // Grid cells are present.
    expect(document.querySelectorAll('.cell').length).toBeGreaterThan(0);
  });

  it('toggles a note when a cell is clicked', async () => {
    render(
      <AppProvider>
        <App />
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByDisplayValue('Caixa')).toBeInTheDocument());
    const cells = document.querySelectorAll<HTMLElement>('.cell');
    const off = Array.from(cells).find((c) => c.dataset.on === '0');
    expect(off).toBeTruthy();
    fireEvent.pointerDown(off!, { clientX: 10, clientY: 10, button: 0, pointerType: 'mouse' });
    fireEvent.pointerUp(window, { clientX: 10, clientY: 10, button: 0, pointerType: 'mouse' });
    await waitFor(() => expect(off!.dataset.on).toBe('1'));
  });
});
