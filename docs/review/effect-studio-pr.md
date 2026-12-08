# feat(effects): add Effect Studio with sortable GPU effects and video keyframes

## Description

Adds an Effect Studio panel to photo and video workspaces. A new image starts with
an empty stack. Adding an effect enables it immediately; the native hover eye
bypasses it while retaining settings, and the trash action removes its instance.
Effects run in the displayed order and can be reordered by grip or keyboard.

## Changes Made

- Kaleidoscope, Prism & Light, Fractal Feedback and experimental Local Normalize.
- Reuse native panels, sliders, visibility, undo/history and nondestructive storage.
- Evaluate the saved effect order in half-float GPU source passes.
- Animate numeric parameters through the existing video keyframe system, using
  stable instance IDs so reordering does not attach animation to a different effect.
- Include stack presets/copy-paste, legacy migration and Community navigation.
- Bypass hidden/neutral stages, reuse the existing texture pool and one result
  cache, and keep feedback spatial rather than storing previous video frames.

## Relationship to companion work

This contribution contains the effect system and its animation support. The
optional [Photo-to-video shortcut](https://github.com/Sebluu/RapidRAW/tree/pr/photo-to-video)
is a separate contribution. Either feature can be merged alone. The shared demo
opens a photo as a still clip, adds effects and animates their sliders.
Color Harmonizer is independent in [#2086](https://github.com/CyberTimon/RapidRAW/pull/2086).

## Testing

- Independent TypeScript, Vite build and stack/animation checks passed.
- Checks cover enabled/bypassed states, legacy sidecars, instance identity,
  reorder/interpolation, project round-trips and copyable preset data.
- Combined Rust check passed; no new dependencies are added.
- [ ] Revised native UI, GPU playback/export and long-run memory verified.

The current preparation uses upstream `dec4d15f`, matching the existing local test
build. Desktop control was unavailable in the agent session. This is a review
preparation, with native coverage and reconciliation onto newer upstream main
remaining before a ready-for-review submission.

## AI Disclaimer

- [x] This PR is created by an AI agent.

The photographer specified the effects and workflow. ChatGPT implemented and
revised the contribution under their direction.
