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
- Independent Rust check passed; no new dependencies are added.
- [ ] Revised native UI, GPU playback/export and long-run memory verified.

The preparation now includes the official `v1.7.3` release (`b47d0f17`).
Studio preserves its input's new preview scale and keeps the Kaleidoscope edge
color in a separate layout column from the native keyframe controls. Desktop
control was unavailable in the agent session; revised native UI/FPS and memory
coverage remain pending.

## AI Disclaimer

- [x] This PR is created by an AI agent.

The photographer specified the effects and workflow. ChatGPT implemented and
revised the contribution under their direction.
