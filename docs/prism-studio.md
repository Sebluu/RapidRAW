# Effect Studio

## Animated photos and video

The current integration targets upstream `main` (`38903c1`). Open the video editor
with the clapperboard button in the library or photo toolbar. From a photo, the
current image becomes a still clip; extend or shorten it on the timeline. With no
media selected, the button opens an empty project so images can be added later.

Effect Studio is available in both workspaces. In a video project, select a clip
or adjustment layer, add an effect, enable its eye and expand its controls. The
numeric sliders use the existing keyframe controls, easing and recording mode.
For example, set Kaleidoscope Rotation to 0° at the start and 90° later, or animate
Prism Separation and Fractal Feedback Scale. Modes, colors, visibility and effect
creation/removal remain static; numeric settings can be animated independently.

Animation channels refer to each effect's stable ID. Preview and export evaluate
the same channels, and project saving preserves them. Integer settings such as
segment counts and echo layers round interpolated values to the nearest integer.
The render cache includes source identity and evaluated effect parameters, so a
changing keyframe invalidates the processed source while unchanged frames reuse it.

Run the animation checks with:

```bash
node --test scripts/test-effect-studio-animation.mjs
```

These cover recording, interpolation, project JSON round trips, effect identity
after reordering/removal and still-image clip duration. Manual testing of this
integration in the native video editor remains necessary.

The creative-effects workspace is separate from Adjustments → Effects. It reuses
RapidRAW's sliders, picker, eye toggles, history and nondestructive metadata.
Controls load on demand. Opening the workspace does not enable an effect.

## Branches

- `feature/prism-studio`: original development before the v1.6.9 port.
- `test/effect-studio-v1.7.0`: isolated Effect Studio port and fixes.
- `test/combined-v1.7.0`: current combined test with Color Harmonizer and Curves.
- `test/combined-v1.6.9-staging`: earlier combined port.
- `test/harmonizer-and-curves`: older integration, before v1.6.9.

The base is the fixed **v1.7.0** release (`00379017`). Later main changes do
not silently change this test baseline. Contribution PR branches stay separate.
The v1.6.9 branches are retained for comparison.

## Effects

- **Kaleidoscope:** radial, mirrored grid, geometric mirrors (3–12 sides),
  horizontal/vertical/four-way/diagonal mirrors, spiral and bounded recursion.
  Source position is independent of the centered symmetry pivot. Mirror size,
  zoom, rotation, edge softness and colored edge vignette remain editable.
  Old triangle settings migrate to three-sided geometric mirrors.
- **Fractal Feedback:** 1–7 progressively scaled and rotated image echoes,
  with decay, strength and optional blur. These are transformed copies of the
  input to this stage, not previous frames of a temporal feedback simulation.
- **Prism & Light:** RGB dispersion or geometric refraction, direction,
  separation, strength and optional blur.
- **Local Normalize · Experimental:** locally balances brightness and contrast to
  reveal shadow detail while protecting highlights and linear RGB ratios.
  It replaces the previous nine-sample normalization toward middle gray.

One instance of each type is supported. Effects can be independently hidden,
removed and saved; their order is fixed rather than freely reorderable.

## Whole image or luminance window

New Feedback and Prism effects start with **Limit by luminance off** and 100%
strength. They replace their input with the transformed image. Lower strength
blends that result with the input to the stage.

Enable **Limit by luminance** to restrict either effect to its low/high range,
with feathering. Switching it off retains the window settings. Blur remains
available in both modes. A full 0–100% window includes scene-linear highlights
above 1.0. Luminance is evaluated on each stage's input RGB; nonlinear source
formats and linear RAW sources can produce different threshold behavior.

Saved effects without the new switch retain luminance masking and their saved
strength. Stacking at high strengths now differs intentionally: Prism processes
Feedback's result instead of replacing it with samples from the original photo.

## GPU pipeline and performance

**Local Normalize → Fractal Feedback → Prism → Kaleidoscope → standard Adjustments
(including Color Harmonizer)**.

All four effects use separate half-float GPU passes through RapidRAW's
existing compute encoder and texture pool. Each pass samples the previous pass's
output. Sampling cost therefore adds across effects instead of multiplying.
Alpha is preserved. Pixel radii and prism separation scale with the shorter
image side (1080px reference), matching preview and export composition.

### Local Normalize

The reference is G'MIC's [waterfall example](https://gmic.eu/gallery/filtering.html)
(`normalize_local 8,10`) and its
[local normalization command](https://gmic.eu/reference/normalize_local.html),
by David Tschumperlé. This is a separate GPU implementation of the local-range
approach, not a pixel-identical G'MIC port.

The filter computes perceptual luminance from linear RGB, using the source's
RAW/sRGB encoding. Separable minimum/maximum filters estimate the neighborhood
range; smoothed bounds and a local average determine a contrast stretch without
forcing regions toward a fixed brightness. The statistics map is limited to a
1024px long side, then sampled smoothly when correcting the original pixels.
Two repeated box blurs approximate Gaussian smoothing using the existing GPU
encoder and texture pool. Full-resolution detail is retained in the source.

- **Amount** blends the local correction; new effects start at 50%. Try 70–100%
  for a stronger HDR-like look. Zero strength and hidden effects bypass the stage.
- **Neighborhood radius** sets the detail scale, in pixels at a 1080px short side.
- **Transition smoothness** controls spatial smoothing of the local bounds and
  average. It no longer acts as an extra strength reduction.

Low-contrast areas fade out of normalization to avoid stretching quantization
noise. Flat fields retain their exposure. Highlight correction fades toward
white; linear gain is bounded to four stops in either direction and cannot push
an in-gamut channel beyond white. Black and scene-linear luminance above white
are retained, including HDR values for RapidRAW's subsequent tone mapper.
The correction cannot reconstruct clipped channels or details absent from the
source, and stronger settings can still reveal noise or halos. Existing saved
slider values remain valid, but intentionally render with the new algorithm.

Only visible, nonzero effects run. Their pipelines are lazy and excluded from
startup warming. Disabled studio effects allocate no studio textures or guided
maps. A single cached result is keyed by source identity and effect uniforms;
ordinary adjustment changes reuse it. Furka's guided coefficients, tone-base, haze and airlight maps are rebuilt from the
processed source when the studio changes. Disabling all four clears the cached
entry. Active effects require intermediate GPU memory, especially for large
exports; the shared texture pool retains memory under its existing limits.

Kaleidoscope now transforms the source in a cached GPU stage before Furka builds
its neighborhood maps. Noise reduction, sharpening and tone tools therefore see
the transformed image; masks remain in output image coordinates. Geometry no
longer remaps only the main shader's center pixel. The colored edge vignette is
part of this source stage and follows subsequent tone and color adjustments.

## Validation

Run the combined workflow for build, regression checks, state persistence,
Rust compilation, WGSL validation and GPU behavior tests. See
[v1.7-testing.md](v1.7-testing.md) for reproducible local tests.

Manual review still needs the real editor: toggles, each geometry mode, undo/redo,
image switches, saved sidecars, masks, original comparison, zoomed preview and
8/16-bit exports. Pay particular attention to high-resolution RAWs on Intel Iris
Xe and to compositions with multiple enabled effects.
