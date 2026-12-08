# feat(video): open a photo directly as a still clip

## Description

Adds a clapperboard entry to the photo toolbar and library. From the photo editor,
it creates a video project containing the currently displayed photo as a still
clip, preserving pending nondestructive edits. Duration can be changed with normal
timeline controls; no intermediate movie or frame sequence is generated.

## Changes Made

- Use the displayed photo instead of a stale library selection.
- Flush pending photo saves before creating the project.
- Create a project from a library selection, or an empty project without one.
- Return to an existing project and retain the desktop/mobile boundary.
- Add English/German labels and a focused still-clip persistence check.

## Relationship to companion work

This can be reviewed and merged independently. Effect Studio adds creative effects
and keyframes; the joint demo opens a photo as a clip and animates those effects.
Color Harmonizer remains in [#2086](https://github.com/CyberTimon/RapidRAW/pull/2086).

[Effect Studio branch](https://github.com/Sebluu/RapidRAW/tree/pr/effect-studio)

## Testing

- TypeScript and Vite production build passed independently.
- Still-clip checks cover default/extended duration, media and saved look reference.
- [ ] Native UI test of this revised branch completed.

Prepared against the existing combined build's upstream base `dec4d15f`.
The OS is Ubuntu 26.04, Intel Iris Xe. Desktop access was blocked in the agent
session, so a native end-to-end result is not claimed. A newer upstream main must
be reconciled before marking this ready for maintainer review.

## AI Disclaimer

- [x] This PR is created by an AI agent.

The photographer specified and iterated on the workflow; ChatGPT implemented and
revised the code under their direction.
