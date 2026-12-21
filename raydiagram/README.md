# Ray Diagrams

Static interactive ray diagrams for a concave mirror, convex mirror and converging lens, with three illustrated drawing lessons.

## Files

- `Convex-Mirror-Drawing-Lesson.mp4` and its JPG poster show the construction of a virtual image (1:58).
- `Converging-Lens-Drawing-Lesson.mp4` and its JPG poster show how to construct a tilted image using two object points (2:00).

- `index.html`: Complete responsive page. The animation, styles and standalone runtime are embedded. There is no build step, account requirement, analytics or external script dependency.
- `Concave-Mirror-Drawing-Lesson.mp4`: 118-second illustrated overhead drawing lesson with coloured pencils, a ruler, hands and step-by-step captions included in the video.
- `Concave-Mirror-Drawing-Lesson.jpg`: Poster image for the drawing lesson's native video player.
- `Ray-Diagrams-Animated.mp4`: 33-second silent H.264 replay, 1280 × 880, 24 fps. Loaded only when the visitor chooses the optional video replay.

Serve this folder at `/raydiagram/`. For a local preview, run `python -m http.server 8000` in this folder and open `http://localhost:8000/`.

## Behaviour

The **Draw it with a teacher** section appears before the interactive diagrams. Its native video player uses `controls`, `playsinline` and `preload="none"`. Visitors can download the lesson or jump directly to the interactive diagrams. The existing 33-second replay remains below the interactive content. All videos start on demand.

Choose a diagram and press **Play light**. Playback lasts ten seconds and supports Pause, Resume and Replay. The ray filter can show all four rays, the arrow-tip pair or the second-point pair. Nothing autoplays.

The convex mirror's dashed backward extensions never carry moving light. In the lens case, the tilted image's arrowhead lies just inside `2F`, while its tail lies beyond `2F`. The diagram uses idealized classroom principal-ray rules; its illustrated light travel is slowed down.

## Validation

The embedded animation's JavaScript and all standalone scripts passed Node syntax checks. A minimal DOM harness exercised scene selection, play/pause/resume/replay, ray filtering and completion at 320 px and 736 px. Geometry checks verified reflection/transmission directions, real-image intersections and virtual extensions. The video was inspected in all three full-diagram states.

Adding the drawing-lesson section preserved the interactive iframe contents exactly. The outer Content Security Policy adds `'self'` only to `img-src` so the local poster can load; all other directives and the iframe's policy remain unchanged. Structural checks verified the original MP4 sources, local poster, accessible lesson heading and description, native playback attributes, and the order of the lesson, interactive diagrams and original replay. No new JavaScript or external dependency was added for the lesson.

A complete browser screenshot check was unavailable in the build environment because a browser executable was not installed.
