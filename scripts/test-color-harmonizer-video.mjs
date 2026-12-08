import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const { outputFiles } = await build({
  stdin: {
    contents: `
    export { addKeys, animateLook, channelsOf, isAnimatablePath, numericLeaves, recordLookEdit } from './src/utils/video/lookAnimation';
    export { DEFAULT_COLOR_HARMONY } from './src/utils/adjustments';
    export { rotateHarmony } from './src/utils/colorHarmony';
    export { connectColorHarmonyVideo, refreshColorHarmonyVideo } from './src/utils/colorHarmonyVideo';
  `,
    resolveDir: root,
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const temporary = mkdtempSync(join(tmpdir(), 'rapidraw-harmonizer-test-'));
const bundle = join(temporary, 'model.mjs');
writeFileSync(bundle, outputFiles[0].text);
const api = await import(pathToFileURL(bundle).href);
process.on('exit', () => rmSync(temporary, { recursive: true, force: true }));
const harmony = () => ({
  ...structuredClone(api.DEFAULT_COLOR_HARMONY),
  rule: 'custom',
  nodes: [10, 190],
  nodeSaturation: [1, 1, 1, 1],
});
const lookWith = (value) => ({ colorHarmony: value });
const nextMicrotask = () => new Promise((resolve) => setImmediate(resolve));

test('all numeric Harmonizer fields expose animatable paths without exposing unrelated arrays', () => {
  const look = {
    ...lookWith(harmony()),
    lumaCurve: [
      [0, 0],
      [1, 1],
    ],
  };
  const leaves = api.numericLeaves(look);
  for (const field of [
    'anchor',
    'strength',
    'width',
    'neutralProtection',
    'nodes.0',
    'nodes.1',
    'nodeSaturation.0',
    'nodeSaturation.1',
  ]) {
    assert.ok(leaves.has(`colorHarmony.${field}`), field);
    assert.ok(api.isAnimatablePath(look, `colorHarmony.${field}`), field);
  }
  assert.ok(!leaves.has('colorHarmony.rule'));
  for (const path of [
    'colorHarmony.nodes.2',
    'colorHarmony.nodes.999',
    'colorHarmony.nodes.-1',
    'colorHarmony.nodes.01',
    'lumaCurve.0.0',
  ]) {
    assert.equal(api.isAnimatablePath(look, path), false, path);
  }
});

test('recording and project round trips interpolate hue nodes, saturation and scalar controls', () => {
  const initial = lookWith(harmony());
  const edited = lookWith({
    ...harmony(),
    strength: 1,
    width: 3,
    neutralProtection: 0.9,
    nodes: [90, 270],
    nodeSaturation: [2, 0, 1, 1],
  });
  const recorded = api.recordLookEdit(initial, edited, 0, 1000, true, 0, 0);
  const restored = JSON.parse(JSON.stringify(recorded));
  const middle = api.animateLook(restored, 500).colorHarmony;
  assert.deepEqual(middle.nodes, [50, 230]);
  assert.deepEqual(middle.nodeSaturation, [1.5, 0.5, 1, 1]);
  assert.equal(middle.strength, 0.5);
  assert.ok(Math.abs(middle.neutralProtection - 0.7) < 1e-8);
  assert.deepEqual(api.animateLook(restored, 1000).colorHarmony, edited.colorHarmony);
  assert.deepEqual(initial.colorHarmony.nodes, [10, 190]);
  assert.deepEqual(initial.colorHarmony.nodeSaturation, [1, 1, 1, 1]);
});

test('palette rotation keys move linked nodes together', () => {
  const start = { ...harmony(), rule: 'complementary', anchor: 10 };
  const paths = ['colorHarmony.anchor', 'colorHarmony.nodes.0', 'colorHarmony.nodes.1'];
  const keyed = api.addKeys(lookWith(start), paths, 0, 0);
  const edited = lookWith(api.rotateHarmony(start, 90));
  const recorded = api.recordLookEdit(keyed, edited, 0, 1000, true, 0);
  const mid = api.animateLook(recorded, 500).colorHarmony;
  assert.deepEqual(Object.keys(api.channelsOf(recorded)).sort(), paths.sort());
  assert.equal(mid.anchor, 50);
  assert.deepEqual(mid.nodes, [50, 230]);
});

test('mask hue/saturation channels follow the selected mask identity', () => {
  const initial = { masks: ['one', 'two'].map((id) => ({ id, subMasks: [], adjustments: lookWith(harmony()) })) };
  const hue = 'masks.#two.adjustments.colorHarmony.nodes.1';
  const saturation = 'masks.#two.adjustments.colorHarmony.nodeSaturation.1';
  const keyed = api.addKeys(initial, [hue, saturation], 0, 0);
  const edited = structuredClone(keyed);
  edited.masks[1].adjustments.colorHarmony.nodes[1] = 270;
  edited.masks[1].adjustments.colorHarmony.nodeSaturation[1] = 2;
  const mid = api.animateLook(api.recordLookEdit(keyed, edited, 0, 1000, true, 0), 500);
  assert.equal(mid.masks[1].adjustments.colorHarmony.nodes[1], 230);
  assert.equal(mid.masks[1].adjustments.colorHarmony.nodeSaturation[1], 1.5);
  assert.deepEqual(mid.masks[0], initial.masks[0]);
});

test('opening the scope late refreshes the paused program after registration', async () => {
  const events = [];
  const disconnect = api.connectColorHarmonyVideo({
    subscribe: async (id) => {
      events.push(['subscribe', id]);
    },
    unsubscribe: async (id) => {
      events.push(['unsubscribe', id]);
    },
    refresh: async () => {
      events.push(['program frame']);
    },
    onError: (error) => {
      throw error;
    },
  });
  await nextMicrotask();
  assert.deepEqual(
    events.map(([event]) => event),
    ['subscribe', 'program frame'],
  );
  disconnect();
  await nextMicrotask();
  assert.equal(events.at(-1)[0], 'unsubscribe');
  assert.equal(events.at(-1)[1], events[0][1]);
});

test('closing while registration is pending skips refresh and releases the subscription', async () => {
  let accept;
  const events = [];
  const pending = new Promise((resolve) => {
    accept = resolve;
  });
  const disconnect = api.connectColorHarmonyVideo({
    subscribe: async (id) => {
      events.push(['subscribe', id]);
      await pending;
    },
    unsubscribe: async (id) => {
      events.push(['unsubscribe', id]);
    },
    refresh: async () => {
      events.push(['frame']);
    },
    onError: (error) => {
      throw error;
    },
  });
  disconnect();
  accept();
  await nextMicrotask();
  assert.deepEqual(
    events.map(([event]) => event),
    ['subscribe', 'unsubscribe'],
  );
});

test('paused program views refresh the program frame while playback keeps its native cadence', () => {
  for (const [playing, program, expected] of [
    [false, true, 'program'],
    [false, false, 'clip'],
    [true, true, null],
    [true, false, null],
  ]) {
    const called = [];
    api.refreshColorHarmonyVideo({
      playing,
      program,
      programFrame: () => {
        called.push('program');
      },
      clipFrame: () => {
        called.push('clip');
      },
    });
    assert.deepEqual(called, expected ? [expected] : []);
  }
});
