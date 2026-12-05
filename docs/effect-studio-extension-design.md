# Effect Studio extension direction

This document records a design assessment. The current implementation supports
the four built-in effects; it does not load external renderer code or expose a
public plugin API.

## Community presets: use the existing path

RapidRAW's preset commands store adjustments as JSON. `effectStudio` is a
copyable adjustment group, so a tool preset can contain an effect stack together
with each instance's ID, visibility and parameters. Existing preset import,
export, preview and Community Presets download paths can carry that data.
The Studio's community button opens the same catalog used by Presets.

This is the smallest useful community format: people can share combinations of
the supported effects through the existing preset submission workflow. A preset
changes data, so it does not need a separate native build. It still requires a
RapidRAW version that implements its effect types and settings. The current
catalog and its review/submission policy remain controlled by its maintainers.

## New effect implementations need a renderer contract

Loading arbitrary effect code against the current internals would bind that code
to `GpuContext`, `ComputeEncoder`, Rust/WGSL uniform layouts, color transforms and
the selected GPU formats. Those are implementation details that upstream may
change. WGSL itself requires a shader's resource interface to match its pipeline
layout; a shader file alone is not a version-independent plugin interface.
See [WGSL resource layout compatibility](https://www.w3.org/TR/WGSL/#resource-layout-compatibility).

A future effect package should target an explicit **effect API version**, rather
than a RapidRAW release number. The host can keep an adapter for an older API as
the internal renderer evolves. This is feasible work, but it is a separate
renderer feature and cannot promise compatibility with every future release.

The first contract should define:

- Stable effect-type IDs, separate per-instance IDs and a versioned settings
  schema. Saved parameters need migrations. Unknown/newer schemas should be
  preserved without being interpreted as an older schema.
- Typed parameter descriptors with defaults, ranges and animation behavior.
  Sliders and keyframe channels can then be generated without effect-specific
  editor code. Modes, integers and continuous values need explicit interpolation
  rules.
- A source-pass interface: declared image inputs/output, dimensions, alpha,
  working color space and transfer function, output precision, timing and
  required host/GPU capabilities.
- Host-owned buffers, bindings, textures and intermediate allocations. Package
  code should not depend on the layout of `GlobalAdjustments` or internal Rust
  types.
- Validation before activation, bounded passes/resources and explicit failure
  handling. An unsupported effect must leave a project recoverable.

Start with stateless image passes. A temporal feedback effect additionally needs
seek/reset rules and deterministic export scheduling; the current Fractal
Feedback effect transforms copies of the current image and has no frame history.

## Adding a built-in effect in a later pull request

New effects can be contributed without a public plugin loader. Keep each change
focused on a built-in type and its compute pass:

1. Define the discriminated settings type, defaults and bounded normalization in
   `src/utils/effectStudio.ts`. Append the type to `STUDIO_EFFECT_TYPES`; existing
   stage IDs must stay stable. Keep per-instance IDs separate from the type.
2. Add controls under `src/components/panel/right/studio`, using the native
   sliders and inputs. The panel already supplies add/remove, bypass, sorting,
   history and the instance-specific keyframe prefix. Add slider labels in
   `src/utils/video/lookLabels.ts` and strings in the locale files.
3. Add the bounded JSON parser and GPU settings in `render/uniforms.rs`. Keep
   Rust and WGSL layouts in sync, including the main shader's global layout.
4. Implement a source pass in the Studio shader or a separate compute group.
   Register its entry point in `render/gpu/compute.rs`, append its stage in
   `effects/studio.rs`, and include all settings in `Params`. The host's compute
   encoder owns intermediate textures and releases them to its pool.
5. Cover legacy settings, bypass, saved order, keyframe paths, cache invalidation
   and shader/layout validation. An effect using neighborhood data must derive
   it from that stage's input, since preceding stages can change the image.

This is the current contribution path, not a stable external ABI. Keep effect
settings and algorithms separate from panel navigation, timeline scheduling and
texture ownership. A descriptor-driven registry can reduce the remaining type
switches when more effects justify it; no placeholder registry is needed now.

## Keep a path to graphs

The present stack is a reorderable, linear processing plan. Instance IDs and parameter
paths already give animation a stable target. A future graph editor can compile
nodes into a host-owned execution plan with declared inputs, outputs and resource
lifetimes. Multiple instances, branching, compositing and cycles need explicit
semantics; adding a node canvas alone would not provide them.

For this contribution, keep the built-in implementation and ordered processing
plan small and reviewable. The preset path, stable IDs and separate compute
passes are useful foundations. A public package loader and node editor should
follow an agreed renderer contract and their own compatibility tests.
