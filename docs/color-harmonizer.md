# Color Harmonizer

Color → Color Harmonizer pulls existing colors toward a selected palette in
OKLab/OKLCH. It complements the fixed hue bands in Color Mixer and the tonal
controls in Color Grading. The initial adjustment is neutral: strength is zero
and node saturation is 100%.

## Using the tool

1. Expand Color Harmonizer. The source histogram is calculated when the panel
   opens, and reused when switching between global and mask controls.
2. Choose Monochromatic, Analogous, Analogous + Complementary, Complementary,
   Split Complementary, Dyad, Triad, Tetrad, Square, or Custom.
3. Drag a node to rotate a linked palette. Custom offers two to four independent
   nodes. Drag the wheel center to rotate the entire palette.
4. Increase Strength, then adjust Pull Width, Neutral Protection and optional
   per-node saturation. The controls use RapidRAW's standard sliders and reset
   behavior. The subsection eye bypasses the adjustment.
5. Match Dominant Hues rotates linked presets toward the strongest detected hue.
   In Custom it positions each node at a different detected hue, strongest first.
   If fewer distinct hues exist, unmatched nodes retain their positions.

For photos the wheel displays a cached **source-preview histogram**. In video
sessions it follows the currently displayed, processed frame, including animated
looks and Effect Studio when available. This scope never changes the chosen
palette automatically. Grayscale frames may have no dominant hue to match.

## Video keyframes

Select a clip or adjustment layer in a video project. Strength, Pull Width,
Neutral Protection, palette rotation and each node's saturation use the native
keyframe diamonds, easing and recording mode. In Custom, each node's hue can also
be keyed independently. Palette rotation keys the anchor and all hue nodes as one
group, keeping a linked palette together. Rule and node count remain static.

The numeric Palette Rotation and Custom node hue sliders appear only in video
mode. Photo editing uses the wheel to position and rotate the palette.

The wheel follows evaluated node hues during playback. Numeric node-array paths
are supported in both frontend preview and native video preview/export, including
mask adjustments. Video keeps the width slider's full 0.25–4 domain so animating
node positions cannot clip the width control's range.

Opening the visible wheel in an existing paused project explicitly refreshes the
program frame. During playback it joins the existing scope stream without
restarting playback. A video-only refresh icon can retry the connection after an
interruption; normal updates do not require it. Subscription tokens do not depend
on a secure-context-only browser UUID API.

## Processing and performance

- Global and mask settings use the same component and nondestructive metadata.
- A 64-byte Rust/WGSL block stores up to four hues, node saturation and the pull
  parameters. The shader preserves OKLab lightness, applies Gaussian attraction
  to the nearest hue, and protects low-chroma pixels. The nearest node is found
  before evaluating the Gaussian, requiring one exponential per affected pixel.
- The GPU specialization bit stays off when all settings are neutral. The shader
  also bypasses inactive adjustments on the generic processing path.
- Histogram analysis and shader processing use the current Rec. 2020 working
  space and matching OKLab transforms.
- Pull Width adapts to the largest gap between nodes, keeping the slider useful
  for both evenly spaced and clustered palettes. Existing larger saved widths
  are preserved.
- Histogram analysis runs on a blocking worker using a bounded sample of the
  cached source preview. It does not trigger a render or GPU readback. A 48-entry
  frontend LRU and shared in-flight requests avoid repeated analysis; palette
  changes do not resample the image.
- Video analysis subscribes only while the expanded wheel intersects the viewport
  and the document is visible. Collapsing, scrolling it out of view, switching
  panels or hiding the window removes the subscription; photo sampling follows
  the same visibility gate.
- Video reuses the existing scope readback on the analytics worker, with at most
  4,096 sampled pixels per existing scope frame. Video playback scopes run every
  200 ms (about five updates per second); the Harmonizer adds no second throttle
  that could discard alternate updates. It adds no GPU readback,
  decoder, frame cache or disk writes. Only the current 72-bin result is sent;
  changing clips cannot add entries to the photo LRU. Opening the wheel while
  paused requests one normal preview refresh to obtain the current scope.
- With no visible subscriber, video sampling returns after one atomic visibility
  check. Active analysis still consumes a small amount of CPU time; zero-cost
  live analysis and unchanged playback performance on every system are not
  guaranteed. Playback timing and long-run memory still need native review.
- The chroma-weighted histogram has 72 circular bins. Smoothing and 30° peak
  separation prevent adjacent shades from occupying several Custom nodes.
- Neutral palette changes save metadata without regenerating an identical
  thumbnail. Global and mask changes participate in the existing history,
  copy/paste, save/reload, preview and export paths.

English and German labels are supplied; other locales use the existing fallback.
Monochrome processing bypasses the Harmonizer. Spatial color smoothing and live
post-adjustment analysis for still photos are outside this feature's scope.

## Validation

```bash
node scripts/test-color-harmonizer-video.mjs
npm run typecheck
npm run build
npm run i18n:runtime-check
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --locked --manifest-path src-tauri/Cargo.toml
cargo test --lib --manifest-path src-tauri/Cargo.toml color_harmony
cargo test --lib --manifest-path src-tauri/Cargo.toml adjustments::color_harmonizer::tests
cargo test --lib --manifest-path src-tauri/Cargo.toml shader_feature_flags_are_independent
cargo test --lib --manifest-path src-tauri/Cargo.toml shaders_compile_on_gpu_backends
```

Additional behavior checks and WGSL validation live on the fork's
`test/color-harmonizer-v1.7.0` branch. They cover adaptive width, circular hues,
distinct peaks, neutral histograms, both output formats and the 64-byte
ColorHarmony layout. Validation tooling is separate from the feature commit.
Current unit tests cover working-space source hues, neutral histograms,
independent shader feature flags and global/mask specialization. The upstream
shader check also compiles the Harmonizer specialization for all output formats.

The photographer tested the v1.7.0 integration on Ubuntu 26.04 with Intel Iris Xe
and confirmed that the Harmonizer workflow and responsiveness work well with
Furka. The prepared branch now incorporates the official `v1.7.3` release at
`b47d0f1746b083425a65eb2b234e0bdf65356bd5`; the earlier human test predates
this integration and the video/keyframe changes. Further review of RAW
color accuracy, mask/history/export parity and other GPU backends is welcome;
automated checks do not replace that coverage.

Suggested review: neutral identity, all presets, independent Custom nodes,
0°/360° wraparound, per-node saturation, masked edits, undo/redo, image switching,
source histogram loading, sidecar reload and 8/16-bit exports. Video regression
coverage includes opening an existing paused project, per-node hue/saturation
recording, mask identity, save/reload and native preview/export interpolation.

## Attribution

Palette rules and Gaussian hue attraction were informed by darktable's
[Color Harmonizer documentation](https://docs.darktable.org/usermanual/development/en/module-reference/processing-modules/color-harmonizer/)
and [implementation](https://github.com/darktable-org/darktable/blob/master/src/iop/colorharmonizer.c).
RapidRAW's implementation uses OKLab/OKLCH rather than darktable's UCS/JCH and
RYB coordinates; it is not pixel-equivalent. The WGSL code was written for
RapidRAW's pipeline rather than copied from darktable's C implementation.

The photographer defined and tested the workflow. ChatGPT produced and revised
much of the implementation and documentation under the photographer's direction.
