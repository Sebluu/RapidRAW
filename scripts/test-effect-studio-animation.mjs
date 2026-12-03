import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { addKeys, animateLook, channelsOf, lookTimeOf, numericLeaves, recordLookEdit } from './src/utils/video/lookAnimation';
      export { createStudioEffect, normalizeEffectStudio } from './src/utils/effectStudio';
      export { createClipItem, mediaDurationTicks } from './src/utils/video/model';
      export { DEFAULT_FPS } from './src/utils/video/time';
      export { TICKS_PER_SECOND } from './src/types/video';
    `,
    resolveDir: root,
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const api = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

const lookWith = (...effects) => ({ effectStudio: { version: 1, effects } });
const parameter = (effect, key) => `effectStudio.effects.#${effect.id}.settings.${key}`;

test('all numeric studio settings have stable animation paths', () => {
  for (const type of ['kaleidoscope', 'fractalFeedback', 'prism', 'localNormalize']) {
    const effect = api.createStudioEffect(type);
    const leaves = api.numericLeaves(lookWith(effect));
    for (const [key, value] of Object.entries(effect.settings)) {
      assert.equal(leaves.has(parameter(effect, key)), typeof value === 'number', `${type}.${key}`);
    }
    assert.ok(![...leaves.keys()].some((path) => path.endsWith('.version')));
  }
});

test('recorded studio values interpolate and survive a project JSON round trip', () => {
  const effect = api.createStudioEffect('prism');
  effect.visible = true;
  effect.settings.angle = 0;
  const path = parameter(effect, 'angle');
  const initial = lookWith(effect);
  const anchored = api.addKeys(initial, [path], 0, 0);
  const edited = lookWith({ ...effect, settings: { ...effect.settings, angle: 90 } });
  const recorded = api.recordLookEdit(anchored, edited, 0, 1000, true, 0);
  const restored = JSON.parse(JSON.stringify(recorded));
  assert.deepEqual(Object.keys(api.channelsOf(restored)), [path]);
  assert.equal(api.animateLook(restored, 0).effectStudio.effects[0].settings.angle, 0);
  assert.ok(Math.abs(api.animateLook(restored, 500).effectStudio.effects[0].settings.angle - 45) < 1e-6);
  assert.equal(api.animateLook(restored, 1000).effectStudio.effects[0].settings.angle, 90);
  assert.equal(api.normalizeEffectStudio(restored.effectStudio).effects[0].id, effect.id);
});

test('reordering or removing other effects preserves the animated effect identity', () => {
  const first = api.createStudioEffect('fractalFeedback');
  const second = api.createStudioEffect('prism');
  second.settings.angle = 10;
  const path = parameter(second, 'angle');
  const keyed = api.addKeys(lookWith(first, second), [path], 0, 0);
  const reordered = { ...keyed, effectStudio: { ...keyed.effectStudio, effects: [second, first] } };
  assert.equal(api.animateLook(reordered, 0).effectStudio.effects[0].settings.angle, 10);
  const removed = { ...keyed, effectStudio: { ...keyed.effectStudio, effects: [first] } };
  assert.doesNotThrow(() => api.animateLook(removed, 500));
  assert.equal(api.animateLook(removed, 500).effectStudio.effects[0].id, first.id);
});

test('still images become timeline clips with adjustable duration', () => {
  const media = { id: 'still', path: '/photo.jpg', kind: 'image' };
  const info = { duration: 0, width: 1920, height: 1080 };
  const clip = api.createClipItem(media, info, { fps: api.DEFAULT_FPS }, null);
  assert.equal(clip.type, 'clip');
  assert.equal(clip.duration, 3 * api.TICKS_PER_SECOND);
  assert.equal(api.mediaDurationTicks(info, 'image'), Number.POSITIVE_INFINITY);
  const extended = { ...clip, duration: 10 * api.TICKS_PER_SECOND };
  assert.equal(api.lookTimeOf(extended, 7 * api.TICKS_PER_SECOND, api.DEFAULT_FPS), 7 * api.TICKS_PER_SECOND);
});
