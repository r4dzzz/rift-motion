---
name: rift-transitions
description: Diagnose and repair motion discontinuities, camera transitions, easing, parallax and speed ramps between shots. Use for “transisi kurang smooth”, an isolated camera move, or an edit that must keep its original timing.
---

# Rift Transitions

For a new motion brief, check current and prior attachments, paths and relevant links. If the user has neither supplied a motion reference nor chosen original direction, ask in their language before designing. Offer a video URL, upload or path, or an original concept. A promised file is still pending. Wait for their answer. Reuse prior choices on revisions. Specific changes to an existing edit do not require a separate style reference.

## Find the discontinuity

Inspect the actual motion before changing any curve. Locate the last stable source pose, peak speed, cut or overlap, and first stable destination pose. Use the time of each displayed frame when intervals vary. For a local example, the following extracts a half-second without changing its cadence.

```sh
ffmpeg -n -v error -ss 2.5 -i input.mp4 -t 0.5 -an -fps_mode passthrough check-%04d.png
```

Select a landmark visible through the move. Record center, scale, angle and time on either side. Compare adjacent velocities over real time. A hard cut can be intentional. Determine whether the issue is a position jump, direction reversal, sudden stop, missing occlusion, dropped frame, or compression artifact.

## Repair the cause

When the source project is available, edit keyframes and preserve unaffected timings. Map a world-space point P to screen anchor A under scale z with translation A minus z times P. Transform the pointer and its target in the same coordinate space. Interpolate zoom in log scale for a constant perceived rate. Preserve genuine changes of direction and measured holds.

To connect position and velocity without an unwanted stop, use cubic Hermite interpolation on each coordinate. For normalized time u, duration d and endpoint velocities v0 and v1 in units per second, evaluate the curve below.

```js
function bridge(u, d, a, b, v0, v1) {
  return (2*u**3 - 3*u*u + 1)*a + (u**3 - 2*u*u + u)*d*v0
       + (-2*u**3 + 3*u*u)*b + (u**3 - u*u)*d*v1
}
```

Check for overshoot before accepting the velocities. For a 3D object use an actual camera and occluders. For a higher frame rate evaluate the animated layers at every new output time. Repeated source frames do not add motion detail. If only a flattened video is available, disclose interpolation artifacts around fingers, text or moving edges.

## Check the join

Render a short preview with handles on both sides and inspect at actual speed and frame by frame. Compare cue times, total duration, audio alignment and the final frame. Keep a separate original master and deliver the repaired result.
