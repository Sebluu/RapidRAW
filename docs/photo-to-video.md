# Photo to video

The clapperboard button in the photo toolbar opens the current image as a still
clip in the video editor. Its initial duration is the existing three seconds;
normal clip trimming can extend it. The current photo is used even if a different
library selection remains in memory. Pending nondestructive adjustments are saved
before the project reads the image and its look.

The library button creates a project from the selection, or an empty project when
nothing is selected. An active project returns to its timeline. Mobile retains
its existing workflow. No encoded intermediate video or frame sequence is made.

This contribution is independent of Color Harmonizer and Effect Studio. A joint
demo can open a photo as a clip, add creative effects and animate their sliders.
Each companion feature can be reviewed and merged separately.

## Review

- Open an edited photo, click the clapperboard and check the still clip and look.
- Shorten/extend the still and save/reopen its project.
- Repeat from a library selection and with nothing selected.
- Check that unsaved photo edits are preserved and an existing project is reused.

```bash
npm run typecheck
npm run build
node --test scripts/test-photo-to-video.mjs
```

Native UI verification on the revised build is pending.
