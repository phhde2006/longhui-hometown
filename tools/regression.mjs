// Run with Node after npm install. No browser profile or live cloud access.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function load(file, mocks) {
  const source = readFileSync(new URL('../src/' + file + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  const dependency = (id) => {
    if (id === 'zustand') return require(id);
    assert.ok(Object.hasOwn(mocks, id), 'Missing test double for ' + id);
    return mocks[id];
  };
  new Function('exports', 'require', outputText)(exports, dependency);
  return exports;
}
function storage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('archive deduplicates cards, preserves the oldest item and rejects failed deletes', () => {
  globalThis.localStorage = storage();
  const { useJourneyStore: store } = load('store/useJourneyStore', { '../data/scenes': { SCENES: [] } });
  const state = store.getState;
  const card = { type: 'print', title: 'example' };
  state().addMemory(card);
  state().addMemory(card);
  assert.equal(state().memories.length, 1);
  for (let i = 1; i < 16; i++) state().addMemory({ ...card, isDigitalCreation: true });
  const full = state().memories;
  assert.equal(full.length, 16);
  state().addMemory({ ...card, isDigitalCreation: true });
  assert.equal(state().memories, full);
  localStorage.setItem = () => {
    throw new Error('storage unavailable');
  };
  state().removeMemory(full[0].id);
  state().clearMemories();
  assert.equal(state().memories, full);
});

test('pending and ambiguous visits do not trigger duplicate writes', async () => {
  globalThis.sessionStorage = storage();
  let calls = 0,
    fail;
  const mock = {
    isCloudbaseConfigured: () => true,
    callCloudbasePgRpc: () => {
      calls++;
      return new Promise((_, reject) => {
        fail = reject;
      });
    },
  };
  const api = () => load('services/communityService', { '../lib/cloudbase': mock });
  const first = api().recordHomecomingVisit();
  assert.equal(await api().recordHomecomingVisit(), null);
  fail(new Error('timeout'));
  await assert.rejects(first, /timeout/);
  assert.equal(await api().recordHomecomingVisit(), null);
  assert.equal(calls, 1);
});

test('gallery requests one lookahead item with an inclusive range', async () => {
  const query = {
    data: [],
    from() {
      return this;
    },
    select() {
      return this;
    },
    order() {
      return this;
    },
    range(...args) {
      this.bounds = args;
      return this;
    },
    eq(...args) {
      this.filter = args;
      return this;
    },
  };
  const { fetchSharedArtworks } = load('services/communityService', {
    '../lib/cloudbase': { getCloudbaseRdb: async () => query },
  });
  await fetchSharedArtworks('print', 9, 8);
  assert.deepEqual(query.bounds, [8, 16]);
  assert.deepEqual(query.filter, ['kind', 'print']);
});

test('late microphone permission after closing the lab releases all tracks', async () => {
  let grant,
    stopped = 0;
  const getUserMedia = () =>
    new Promise((resolve) => {
      grant = resolve;
    });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: { getUserMedia } },
  });
  const { soundEngine: engine } = load('audio/SoundEngine', {
    '../data/soundscapes': { SOUND_PRESETS: [] },
  });
  engine.ensureContext = () => ({ state: 'running' });
  engine.echoDelay = engine.analyser = engine.canyonConvolver = {};
  const attempt = engine.startMicrophone();
  engine.stopMicrophone();
  grant({
    getTracks: () =>
      [1, 2].map(() => ({
        stop() {
          stopped++;
        },
      })),
  });
  assert.equal((await attempt).cancelled, true);
  assert.equal(stopped, 2);
});
test('backup merges unique records only and refuses invalid input atomically', () => {
  globalThis.localStorage = storage();
  const { useJourneyStore: store } = load('store/useJourneyStore', { '../data/scenes': { SCENES: [] } });
  const state = store.getState;
  state().addMemory({
    type: 'print',
    typeLabel: 'print',
    accentColor: '#123456',
    title: 'example',
    region: 'local',
    note: '',
    isDigitalCreation: true,
  });
  const card = state().memories[0];
  const backup = JSON.stringify({ version: 1, memories: [card] });
  state().clearMemories();
  state().restoreMemories(backup);
  state().restoreMemories(backup);
  assert.equal(state().memories.length, 1);
  assert.equal(state().memories[0].id, card.id);
  state().restoreMemories(
    JSON.stringify({
      version: 1,
      memories: [
        { ...card, id: 'mem-1-xyz' },
        { ...card, previewDataUrl: 'https://example.org/image' },
      ],
    }),
  );
  assert.equal(state().memories.length, 1);
});
