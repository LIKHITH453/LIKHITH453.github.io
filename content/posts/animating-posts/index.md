---
title: "Animating a post"
date: 2026-11-24T00:11:58+05:30
draft: true
summary: "Three CSP-safe ways to put motion inside a post: animated SVG, GIF, and self-hosted MP4."
tags: ["meta", "howto"]
---

Notes to myself about adding motion to a post. Markdown cannot carry raw HTML
here (the Goldmark renderer has `unsafe: false`, and the CSP forbids inline
scripts), so there are exactly three routes that work, and all of them are
local files.

## 1. Animated SVG — diagrams, flow fields, schematics

Small, sharp at any size, and it animates without JavaScript. Draw it by hand,
or export from Inkscape/Illustrator and animate the parts with `<animate>` or CSS
inside the SVG.

![Streamlines separating and reattaching over a backward-facing step](step-flow.svg)

```markdown
![Streamlines separating and reattaching over a backward-facing step](step-flow.svg)
```

This one is about 3 KB. Keep the animations slow and looping; a strobe in a
diagram is worse than no animation.

## 2. GIF — quick simulation output

Fifty-six kilobytes for ninety frames of gradient descent:

![Gradient descent on a quadratic bowl](descent.gif)

```markdown
![Gradient descent on a quadratic bowl](descent.gif)
```

Made from matplotlib frames:

```bash
# frames written as _frame_000.png … _frame_089.png
magick -delay 5 -loop 0 _frame_*.png -resize 600x -layers Optimize descent.gif
```

GIFs cannot be paused, so keep them short. They are also 16-bit colour, which
makes contour plots band.

## 3. MP4 — the same thing, pausable and smaller

{{< video src="descent.mp4" poster="descent-poster.jpg" caption="The same run as MP4: 44 KB, half the weight, and the reader can pause it." >}}

```markdown
{{</* video src="descent.mp4" poster="descent-poster.jpg" caption="…" */>}}
```

`{{</* video */>}}` takes `src`, `poster`, `caption`, `width`, and
`autoplay="true" loop="true" controls="false"` for a silent looping demo.
The file sits in the same folder as the post, so nothing is uploaded anywhere.

```bash
ffmpeg -framerate 20 -i _frame_%03d.png \
       -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" \
       -c:v libx264 -pix_fmt yuv420p -crf 26 -movflags +faststart descent.mp4
```

## Choosing

| Format | Use for | Cost |
| --- | --- | --- |
| SVG | diagrams, schematics, vector flow | KBs, crisp, loops forever |
| GIF | short simulation output, no controls needed | heavy, cannot pause |
| MP4 | anything longer than a couple of seconds | smallest, pausable |

## Limits worth remembering

- No JavaScript inside a post. Nothing runs `unsafe-inline`, so a pasted
  `<script>` is displayed as text.
- No third-party embeds — a YouTube iframe or a Giphy GIF is blocked by the
  CSP. Download the file and host it here instead.
- Anything that moves should stop for readers who ask it to
  (`prefers-reduced-motion`). CSS and SVG honour it; GIFs cannot, which is one
  more reason to prefer MP4.

For mathematical animation, [Manim](https://www.manim.community/) renders to
MP4 and drops straight into route 3.

Delete this post when the real one exists — it is a draft, so it is invisible on
the live site until `draft` is set to `false`.
