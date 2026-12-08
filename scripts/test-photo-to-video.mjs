import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const { outputFiles } = await build({
  stdin: {
    contents: `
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

test('a photo creates a still clip with an extendable duration and its look reference', () => {
  const media = { id: 'photo', path: '/photo.jpg', kind: 'image' };
  const info = { duration: 0, width: 4032, height: 3024 };
  const clip = api.createClipItem(media, info, { fps: api.DEFAULT_FPS }, 'saved-photo-look');
  assert.equal(clip.type, 'clip');
  assert.equal(clip.media, media.id);
  assert.equal(clip.look, 'saved-photo-look');
  assert.equal(clip.duration, 3 * api.TICKS_PER_SECOND);
  assert.equal(api.mediaDurationTicks(info, 'image'), Number.POSITIVE_INFINITY);
  const restored = JSON.parse(JSON.stringify({ ...clip, duration: 14 * api.TICKS_PER_SECOND }));
  assert.equal(restored.look, clip.look);
  assert.equal(restored.duration, 14 * api.TICKS_PER_SECOND);
});
