import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const file = readFileSync(new URL('../src/utils/effectStudio.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(file, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const model = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputText).toString('base64'));

test('empty studio is neutral and explicitly added effects start enabled', () => {
  assert.deepEqual(model.normalizeEffectStudio(undefined), { version: 2, effects: [] });
  assert.deepEqual(model.normalizeEffectStudio({ effects: [] }), { version: 2, effects: [] });
  const types = ['kaleidoscope', 'fractalFeedback', 'prism', 'localNormalize'];
  const state = model.normalizeEffectStudio({
    version: 2,
    effects: types.map(model.createStudioEffect),
  });
  assert.deepEqual(
    state.effects.map((effect) => effect.type),
    types,
  );
  assert.ok(state.effects.every((effect) => effect.visible === true));
  const updated = state.effects.map((effect) => (effect.type === 'prism' ? { ...effect, visible: false } : effect));
  const next = model.normalizeEffectStudio({ version: 1, effects: updated });
  assert.equal(next.effects.find((effect) => effect.type === 'prism').visible, false);
  assert.equal(next.effects.find((effect) => effect.type === 'fractalFeedback').visible, true);
});

test('added effect instances have distinct stable identities and preserve saved visibility', () => {
  const first = model.createStudioEffect('prism');
  const second = model.createStudioEffect('prism');
  assert.notEqual(first.id, second.id);
  first.visible = false;
  const restored = model.normalizeEffectStudio(JSON.parse(JSON.stringify({ effects: [first] })));
  assert.equal(restored.effects[0].id, first.id);
  assert.equal(restored.effects[0].visible, false);
});

test('the built-in type IDs match GPU source-stage IDs', () => {
  const source = readFileSync(new URL('../src-tauri/src/effects/studio.rs', import.meta.url), 'utf8');
  const stages = source.slice(source.indexOf('fn stages('), source.indexOf('pub fn key('));
  const entries = [...stages.matchAll(/"(studio_[a-z_]+)"/g)].map((match) => match[1]);
  const rendererEntries = {
    localNormalize: 'studio_normalize',
    fractalFeedback: 'studio_feedback_pass',
    prism: 'studio_prism_pass',
    kaleidoscope: 'studio_kaleidoscope_pass',
  };
  assert.deepEqual(
    model.STUDIO_EFFECT_TYPES.map((type) => rendererEntries[type]),
    entries,
  );
  const uniforms = readFileSync(new URL('../src-tauri/src/render/uniforms.rs', import.meta.url), 'utf8');
  const ids = uniforms.match(/pub const STUDIO_EFFECT_TYPES[^=]+=(\s*\[[^;]+\]);/)[1];
  assert.deepEqual(
    [...ids.matchAll(/"([a-zA-Z]+)"/g)].map((match) => match[1]),
    model.STUDIO_EFFECT_TYPES,
  );
});

test('ordered stacks survive saving, while legacy insertion order retains the old rendering', () => {
  const effects = ['kaleidoscope', 'prism', 'localNormalize', 'fractalFeedback'].map(model.createStudioEffect);
  const legacy = model.normalizeEffectStudio({ version: 1, effects });
  assert.deepEqual(
    legacy.effects.map((effect) => effect.type),
    model.STUDIO_EFFECT_TYPES,
  );
  const current = model.normalizeEffectStudio(JSON.parse(JSON.stringify({ version: 2, effects })));
  assert.deepEqual(current.effects, effects);
  assert.equal(current.version, 2);
  assert.deepEqual(model.normalizeEffectStudio(current), current);
});

test('reordering is immutable and rejects stale or invalid drag results', () => {
  const state = model.normalizeEffectStudio({
    version: 2,
    effects: ['prism', 'kaleidoscope', 'localNormalize'].map(model.createStudioEffect),
  });
  state.effects[0].visible = false;
  const ids = state.effects.map((effect) => effect.id);
  const next = model.reorderStudioEffects(state, [...ids].reverse());
  assert.deepEqual(
    next.effects.map((effect) => effect.id),
    [...ids].reverse(),
  );
  assert.deepEqual(
    state.effects.map((effect) => effect.id),
    ids,
  );
  assert.equal(next.effects[2], state.effects[0]);
  for (const invalid of [[ids[0]], [ids[0], ids[0], ids[2]], [...ids.slice(0, 2), 'stale']]) {
    assert.equal(model.reorderStudioEffects(state, invalid), state);
  }
  assert.equal(model.reorderStudioEffects(state, ids), state);
});

test('malformed presets cannot give different effects the same drag and animation identity', () => {
  const first = model.createStudioEffect('prism');
  const second = { ...model.createStudioEffect('kaleidoscope'), id: first.id };
  const normalized = model.normalizeEffectStudio({ version: 2, effects: [first, second] });
  assert.equal(new Set(normalized.effects.map((effect) => effect.id)).size, 2);
  assert.deepEqual(model.normalizeEffectStudio(normalized), normalized);
});

test('saved kaleidoscope settings are preserved when adding creative modules', () => {
  const kaleidoscope = model.createStudioEffect('kaleidoscope');
  kaleidoscope.settings.mode = 'geometric';
  kaleidoscope.settings.mirrorSize = 6;
  const effects = [kaleidoscope, model.createStudioEffect('fractalFeedback')];
  const saved = JSON.stringify({ version: 2, effects });
  const state = model.normalizeEffectStudio(JSON.parse(saved));
  assert.equal(state.effects[0].settings.mirrorSize, 6);
  assert.equal(state.effects.length, 2);
});

test('luminance bounds are finite and sorted for both effects', () => {
  for (const normalize of [model.normalizeFeedback, model.normalizePrism]) {
    const settings = normalize({ maskLow: 85, maskHigh: 20, feather: 999, blur: -20 });
    assert.equal(settings.maskLow, 20);
    assert.equal(settings.maskHigh, 85);
    assert.equal(settings.feather, 100);
    assert.equal(settings.blur, 0);
  }
});

test('older triangle effects migrate and duplicate types are ignored', () => {
  const old = { ...model.createStudioEffect('kaleidoscope'), settings: { mode: 'triangle', grid: 4 } };
  const state = model.normalizeEffectStudio({ version: 1, effects: [old, old] });
  assert.equal(state.effects.length, 1);
  assert.equal(state.effects[0].settings.mode, 'geometric');
  assert.equal(state.effects[0].settings.mirrorSize, 0.5);
});

test('invalid creative values cannot reach the GPU settings', () => {
  assert.equal(model.normalizeFeedback({ amount: Infinity }).amount, 100);
  assert.equal(model.normalizePrism({ separation: 10000 }).separation, 60);
  assert.equal(model.normalizeLocalNormalize({ radius: -10 }).radius, 2);
});

test('local normalization retains saved values and bounds its new spatial controls', () => {
  assert.equal(model.createStudioEffect('localNormalize').settings.amount, 50);
  const effect = { ...model.createStudioEffect('localNormalize'), settings: { amount: 25, radius: 32, smoothing: 80 } };
  const saved = model.normalizeEffectStudio(JSON.parse(JSON.stringify({ effects: [effect] }))).effects[0];
  assert.deepEqual(saved.settings, effect.settings);
  assert.deepEqual(model.normalizeLocalNormalize({ amount: -5, radius: 500, smoothing: NaN }), {
    amount: 0,
    radius: 64,
    smoothing: 50,
  });
});

test('new effects cover the whole image and preserve an explicit luminance choice', () => {
  for (const type of ['fractalFeedback', 'prism']) {
    const effect = model.createStudioEffect(type);
    assert.equal(effect.settings.luminanceEnabled, false);
    assert.equal(effect.settings.amount, 100);
    effect.settings.maskLow = 25;
    effect.settings.maskHigh = 70;
    effect.settings.luminanceEnabled = true;
    const reload = model.normalizeEffectStudio(JSON.parse(JSON.stringify({ effects: [effect] })));
    assert.equal(reload.effects[0].settings.luminanceEnabled, true);
    const unmasked = model.normalizeEffectStudio({
      effects: [{ ...effect, settings: { ...effect.settings, luminanceEnabled: false } }],
    });
    assert.equal(unmasked.effects[0].settings.luminanceEnabled, false);
    assert.equal(unmasked.effects[0].settings.maskLow, 25);
    assert.equal(unmasked.effects[0].settings.maskHigh, 70);
  }
});

test('legacy effects retain their luminance windows and blend amounts', () => {
  for (const type of ['fractalFeedback', 'prism']) {
    const effect = model.createStudioEffect(type);
    delete effect.settings.luminanceEnabled;
    effect.settings.amount = 38;
    effect.settings.maskLow = 20;
    effect.settings.maskHigh = 80;
    const saved = model.normalizeEffectStudio({ effects: [effect] }).effects[0];
    assert.equal(saved.settings.luminanceEnabled, true);
    assert.equal(saved.settings.amount, 38);
    assert.equal(saved.settings.maskLow, 20);
    assert.equal(saved.settings.maskHigh, 80);
  }
});
