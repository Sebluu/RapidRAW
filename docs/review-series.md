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
check passed. Focused stack/animation/still-clip checks passed. All five native Color Harmonizer
unit tests passed (working-space colors, current video frames, padding, neutral
and transparent pixels, throttling and subscription cleanup). Revised native UI, playback timing, memory and export
review remain pending because the session cannot connect to the desktop.

These preparations use `dec4d15f321d70dd7751ec60cb2cda9462141082`, the upstream
base already in the supplied test build. Upstream `main` was observed at
`b47d0f1746b083425a65eb2b234e0bdf65356bd5` (1.7.3) on 2026-12-08. Reconcile
onto that newer base and repeat native review before submitting ready-for-review
PRs. The branch split itself does not include unrelated upstream upgrades.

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
