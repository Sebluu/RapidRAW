# Photo animation review series

The new entry point and creative effects are separate contributions on a common
upstream base. Each branch can be selected independently. Color Harmonizer keeps
its existing PR and has a separate prepared update. The combined test branch
contains the complete demonstration workflow.

| Contribution                 | Branch                                | Proposed description                                        |
| ---------------------------- | ------------------------------------- | ----------------------------------------------------------- |
| Photo to video               | `pr/photo-to-video`                   | [PR draft](review/photo-to-video-pr.md)                     |
| Effect Studio + keyframes    | `pr/effect-studio`                    | [PR draft](review/effect-studio-pr.md)                      |
| Color Harmonizer video scope | `review/color-harmonizer-video`       | [Update draft for #2086](review/color-harmonizer-update.md) |
| Combined demonstration       | `test/harmonizer-effect-studio-video` | All three together                                          |

Two commits in one PR can be cherry-picked separately, but separate branches and
cross-linked PRs give the maintainer a clearer independent review and merge choice.
The joint demo and companion links explain how the pieces work together.

## Validation and submission status

All independent frontend builds and type checks passed. The combined native Rust
check passed. Focused stack/animation/still-clip checks passed. All eight focused native harmony tests passed, including frame sampling,
subscription cleanup, global/mask specialization and hue/saturation interpolation
in the native preview/export path. Seven frontend Harmonizer regressions cover
keyframe recording/round-trips, masks, late opening, cancellation and paused/program
frame routing. Playback follows the native scope cadence of 200 ms. The combined Vulkan
shader/pipeline test passed on llvmpipe (LLVM 21.1.8); this validates shader
compilation without a desktop window and does not establish playback FPS. Revised native UI, playback timing, memory and export
review remain pending because the session cannot connect to the desktop.

All preparations now include the official `v1.7.3` release,
`b47d0f1746b083425a65eb2b234e0bdf65356bd5`. The shared build and independent
branches use the 1.7.3 version metadata and the upstream rendering changes.
The original Human/UI test predates this revision; revised desktop playback,
FPS and long-run memory review remain separate from automated verification.

No new upstream PRs have been submitted from this preparation.

## Local continuation

Close the existing RapidRAW development process, then update the original checkout:

```bash
cd /home/serafin/Projekte/RapidRAW-Harmonizer
git fetch origin
git switch test/harmonizer-effect-studio-video
git pull --ff-only origin test/harmonizer-effect-studio-video
npm start
```

Dependencies have not changed. `git fetch` and `git switch` alone do not advance an
existing local branch. If the fast-forward fails, inspect the divergence while
preserving local changes.

Choose **Continue Session** and use `/home/serafin/Music/Sets/Titelbilder`, including
its existing `.rrproj` project. Review the enabled eye on hover, persistent bypass
eye, still-clip entry, animated effects and Harmonizer updates while visible.
Close/collapse/scroll away from the Harmonizer and verify that no more scope
subscriptions remain. The original source folder is read-only to this agent.
