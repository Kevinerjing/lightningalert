# Ray Diagrams

Static interactive ray diagrams for a concave mirror, convex mirror and converging lens.

## Files

- `index.html`: Complete responsive page. The animation, styles and standalone runtime are embedded. There is no build step, account requirement, analytics or external script dependency.
- `Ray-Diagrams-Animated.mp4`: 33-second silent H.264 replay, 1280 × 880, 24 fps. Loaded only when the visitor chooses the optional video replay.

Serve this folder at `/raydiagram/`. For a local preview, run `python -m http.server 8000` in this folder and open `http://localhost:8000/`.

## Behaviour

Choose a diagram and press **Play light**. Playback lasts ten seconds and supports Pause, Resume and Replay. The ray filter can show all four rays, the arrow-tip pair or the second-point pair. Nothing autoplays.

The convex mirror's dashed backward extensions never carry moving light. In the lens case, the tilted image's arrowhead lies just inside `2F`, while its tail lies beyond `2F`. The diagram uses idealized classroom principal-ray rules; its illustrated light travel is slowed down.

## Validation

The embedded animation's JavaScript and all standalone scripts passed Node syntax checks. A minimal DOM harness exercised scene selection, play/pause/resume/replay, ray filtering and completion at 320 px and 736 px. Geometry checks verified reflection/transmission directions, real-image intersections and virtual extensions. The video was inspected in all three full-diagram states.

A complete browser screenshot check was unavailable in the build environment because a browser executable was not installed.
