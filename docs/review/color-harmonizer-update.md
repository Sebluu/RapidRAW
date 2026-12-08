# Proposed update for Color Harmonizer PR #2086

Keep the existing PR and its demonstration media. Replace its stale source-only
histogram description with the behavior below when updating its head and body.

## Updated behavior

- Photos retain the bounded 48-image source-histogram LRU.
- In a video session, the wheel follows the displayed processed frame, including
  animated looks and Effect Studio when that companion feature is present.
- Updates run only while the expanded wheel intersects the viewport and the
  document is visible. Collapse, panel changes, scroll-out and window hiding
  unsubscribe. Video results never enter the photo cache.
- Reuse RapidRAW's existing scope readback and analytics worker, sample at most
  4,096 pixels, and limit updates to five per second. No new decoder, GPU readback,
  frame cache or disk writes are introduced. A paused reveal refreshes the normal
  preview once. The result is a current 72-bin histogram, not a frame history.
- The display does not automatically move the user's palette nodes.

Active analysis has a small CPU cost. Zero-cost analysis and unchanged playback
on every system are not promised. Native timing and memory coverage remain open.

## Review preparation

[Prepared head](https://github.com/Sebluu/RapidRAW/tree/review/color-harmonizer-video)

The preparation merges upstream through `dec4d15f` into the existing PR lineage.
It contains no Effect Studio implementation or photo-to-video shortcut. The public
PR head and description are left for the reviewed update, preserving its original
media and human-test attribution. Earlier human testing predates this new video
scope; it must not be presented as validation of the revised behavior.

TypeScript and Vite build passed independently. The combined Rust check passed.
All five targeted native tests passed: source/current-frame hues, row padding,
neutral/transparency, subscription removal, throttling and delayed cleanup.

```bash
cargo test --offline --locked --lib --manifest-path src-tauri/Cargo.toml adjustments::color_harmonizer::tests
```

The revised native UI, playback timing and memory review remain pending.
