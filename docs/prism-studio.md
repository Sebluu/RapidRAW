# Effect Studio

Effect Studio is a separate workspace for creative image effects in the photo
and video editors. It uses RapidRAW's panel header, collapsible sections, sliders,
visibility toggles, history and nondestructive adjustment storage.

## Add, bypass and remove effects

A fresh image has an empty effect stack and is unchanged. Use the plus beside an
effect name to add it. The module opens enabled with useful settings, so adding
it immediately shows its result. An open eye beside the title means the effect
is enabled; a crossed-out eye means it is bypassed. As in the standard adjustment sections, the enabled eye appears on header
hover; a bypassed effect keeps its crossed-out eye visible. Clicking it bypasses
processing while retaining the settings. The trash button removes the instance.

Existing saved amounts and visibility are preserved. Removing and re-adding a
module creates a new instance ID, so a previous instance's animation cannot
attach to the new one. One instance of each built-in type is currently supported.

Added effects run **from top to bottom** in the panel. Drag a module's grip to
change the processing order; a focused grip also accepts the up/down arrow keys.
Releasing a drag creates one undoable edit. New modules append to the stack.
Order is part of the saved adjustments, project and preset, while keyframes stay
attached to their instance IDs. Version 1 sidecars migrate from their previous
fixed processing order without changing their result.

Available modules:

1. **Local Normalize · Experimental:** recover local shadow detail and balance
   brightness; new instances start at 50% amount.
2. **Fractal Feedback:** blend progressively scaled and rotated copies of the
   current input, with decay, strength and blur. This is spatial feedback rather
   than a history of previous video frames.
3. **Prism & Light:** RGB dispersion or geometric refraction, with direction,
   separation, strength and blur.
4. **Kaleidoscope:** radial, mirror, grid, spiral, fractal and geometric patterns,
   source position, zoom, rotation and segment-edge treatments.

Feedback and Prism start at 100% strength with luminance limiting off. Lower
strength blends with the input to that stage. Enable luminance limiting to use
the low/high range and feathering; disabling it retains the saved window. Legacy
effects without this switch keep their previous luminance-limited behavior.

## Animated photos and video

The clapperboard button in the library or photo toolbar opens the video editor.
From a photo, the current image becomes a still clip whose duration can be
extended or shortened. With no selection, an empty project accepts media later.

In a video project, select a clip or adjustment layer, add an effect and expand
its controls. Numeric sliders use the existing keyframe controls, easing and
recording mode. For example, animate Kaleidoscope Rotation from 0° to 90°, Prism
Separation or Feedback Scale. Integer settings round interpolated values; modes,
colors, visibility and adding/removing modules remain static.

Animation channels use stable per-instance IDs. Saving a project preserves them,
and the existing preview and export paths evaluate the same channels.

## Presets and future extensions

Effect Studio is an explicit group in copy/paste settings and is included in
tool/style preset data. Effect presets can be imported, exported and shared
through the existing Community Presets workflow. The community button in the
Studio header opens that catalog. A receiving version must implement the effect
types used by the preset.

External effect implementations and a future node editor need a versioned
renderer contract. See the [extension design assessment](effect-studio-extension-design.md).

## Rendering and performance

The four modules use half-float GPU source passes before standard adjustments.
Each pass reads the previous pass's output. The renderer retains ownership of
textures through its existing compute encoder and texture pool. Alpha is
preserved. Pixel radii and separation scale from a 1080px short-side reference.
Both luminance weights and chosen edge colors use the current working space.

Hidden effects and zero-strength stages bypass processing. Controls load when
expanded. A single cached result includes source identity and evaluated effect
parameters; keyframe changes invalidate it, while ordinary adjustment edits reuse
it. Neighborhood maps are rebuilt from the processed source, so subsequent tone,
detail and masking tools see consistent input. Active stages consume intermediate
GPU memory, especially for large exports. The cache key also includes processing
order. The 1.7.3 input preview scale is retained through the Studio cache, so
upstream sharpening uses the correct texel scale. The Kaleidoscope edge-color
input occupies a separate layout column beside the vignette slider and cannot
cover its keyframe controls. Source denoising and motion blur retain their upstream positions before
the Studio passes.

### Local Normalize

The reference is G'MIC's [waterfall example](https://gmic.eu/gallery/filtering.html)
and [local normalization command](https://gmic.eu/reference/normalize_local.html),
by David Tschumperlé. This is a separate GPU implementation, not a pixel-identical
port.

Separable minimum/maximum filters estimate the perceptual-luminance neighborhood
range. Smoothed bounds and a local average guide the contrast stretch. Statistics
are computed on a map limited to a 1024px long side, while correction retains the
full-resolution source. Existing pooled box blurs smooth the maps.

Flat fields, black and scene-linear highlights above white are retained. The
correction preserves linear RGB ratios, fades in low-contrast areas and toward
white, and bounds gain to four stops in either direction. Strong settings can
still reveal noise or halos and cannot reconstruct clipped or absent detail.

## Validation

When updating an existing local test checkout, stop the running app and update
the local branch before rebuilding. `git fetch` downloads remote changes but
does not advance an existing local branch; switching back to it is not an update.

```bash
git fetch origin
git switch test/harmonizer-effect-studio-video
git pull --ff-only origin test/harmonizer-effect-studio-video
npm ci
npm start
```

The fast-forward update stops if the checkout has diverged, preserving local work.
For UI review, verify an empty stack, enabled additions, both eye states, removal,
pointer and keyboard sorting, a saved/reopened stack and community navigation at
normal panel widths. In video mode, also check an animated clip after reordering.

```bash
node --test scripts/test-effect-studio.mjs scripts/test-effect-studio-animation.mjs
npm run typecheck
npm run build
npm run i18n:runtime-check
cargo fmt -p RapidRAW --manifest-path src-tauri/Cargo.toml -- --check
cargo check --locked --manifest-path src-tauri/Cargo.toml
cargo test --locked --lib --manifest-path src-tauri/Cargo.toml studio_
cargo test --locked --lib --manifest-path src-tauri/Cargo.toml shaders_compile_on_gpu_backends -- --nocapture
```

Behavior checks cover empty/enabled/bypassed states, legacy sidecars, instance
identity, order migration and permutations, recording, interpolation, project JSON,
copyable preset data and still-clip duration. Native review should also cover
undo/redo, image switches, masks, original comparison, zoomed preview and 8/16-bit
exports, including high-resolution RAWs and compositions with several effects.
