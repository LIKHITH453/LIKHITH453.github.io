# Gradient Thinker

My personal blog: notes on simulation, machine learning, and the math between
them. Static site built with [Hugo](https://gohugo.io/) and the
[PaperMod](https://github.com/adityatelange/hugo-PaperMod) theme, published to
GitHub Pages at <https://likhith453.github.io/>.

---

## Preview it on your own computer

```bash
cd ~/gradient-thinker
hugo server
```

Then open <http://localhost:1313> in your browser. The page reloads by itself
when you save a file. Press `Ctrl+C` in the terminal to stop the server.

Hugo lives at `~/.local/bin/hugo` on this machine (installed without root).
If `hugo` is not found in a new terminal, run `~/.local/bin/hugo server`
instead, or add this line to `~/.bashrc`:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

## Write a new post

1. Create a file `content/posts/my-idea.md`.
2. Start it with front matter (the part between `---` lines):

```yaml
---
title: "My idea"
date: 2026-11-24
draft: false          # true = visible only with `hugo server -D`
summary: "One sentence for the post list."
tags: ["simulation"]
---
```

3. Write Markdown below it. Save, look at the preview, repeat.
4. Delete `content/posts/hello-world.md` once you have a real first post
   (`rm content/posts/hello-world.md`, then commit).

Hotkeys in the preview: `r` reloads, `D` toggles drafts.

## Publish

Your site is rebuilt automatically by GitHub Actions on every push to `main`:

```bash
git add .
git commit -m "Add post about X"
git push
```

Then open the **Actions** tab on GitHub and wait for the green check. The live
site updates a minute or two later. If a run fails, open it and read the step
that turned red — the workflow also fails on purpose if the build loses its
security policy or picks up inline scripts.

## What is in this repo

| Path | What it does |
| --- | --- |
| `hugo.yaml` | Site settings: title, menus, theme parameters |
| `content/` | Your writing. `content/posts/` is the blog itself |
| `static/` | Files copied as-is (`/js/*.js`, favicons) |
| `layouts/_partials/head.html` | Copy of the theme's head, with a CSP added and inline theme script externalised |
| `layouts/_partials/footer.html` | Copy of the theme's footer, with inline scripts externalised |
| `static/js/theme-init.js` | Applies your light/dark preference before first paint |
| `static/js/main.js` | Theme toggle, copy buttons, back-to-top, smooth anchors |
| `static/katex/` | Self-hosted KaTeX CSS and fonts for math posts |
| `themes/PaperMod` | Theme, as a git submodule pinned to one commit |
| `.github/workflows/deploy.yml` | Builds and publishes the site |
| `.github/dependabot.yml` | Monthly PRs to update the theme and Actions |

## Animating a post

Motion inside a post has to be a local file: raw HTML is disabled and the CSP
blocks third-party embeds. Three routes, all covered in the draft post
`content/posts/animating-posts/` (copy it as a template):

| Format | Best for | Notes |
| --- | --- | --- |
| Animated SVG | diagrams, schematics, vector flow fields | KBs; animates with `<animate>` or CSS inside the file; no JS |
| GIF | short simulation output | heavy, cannot be paused, 256 colours |
| MP4 | anything longer, or that a reader may want to pause | smallest; use the `video` shortcode |

```markdown
![Streamlines over a backward-facing step](step-flow.svg)
![Gradient descent](descent.gif)

{{</* video src="descent.mp4" poster="descent-poster.jpg" caption="…" */>}}
```

The `video` shortcode accepts `src`, `poster`, `caption`, `width`, and
`autoplay="true" loop="true" controls="false"`. Put the media in the post's own
folder (`content/posts/<slug>/index.md` + files) so Hugo hashes and copies it
with the post.

Frames → GIF/MP4:

```bash
magick -delay 5 -loop 0 _frame_*.png -resize 600x -layers Optimize descent.gif
ffmpeg -framerate 20 -i _frame_%03d.png -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" \
       -c:v libx264 -pix_fmt yuv420p -crf 26 -movflags +faststart descent.mp4
```

Honour `prefers-reduced-motion` in CSS and SVG. GIFs ignore it, which is why
MP4 with controls is the better default. For mathematical animation,
[Manim](https://www.manim.community/) renders to MP4 directly.

## Math in a post

Add `math: true` to the front matter, then write LaTeX between `$...$` for
inline math and `$$...$$` for a display equation. Hugo renders it at build time
with KaTeX (`layouts/_markup/render-passthrough.html`), producing HTML and
MathML, so pages need no maths JavaScript and the CSP is unchanged. An invalid
formula fails the build (`throwOnError: true`) instead of showing raw TeX.

KaTeX 0.16.45 is self-hosted under `static/katex/` (CSS, fonts, licence). Its
stylesheet is linked only on pages with `math: true`
(`layouts/_partials/extend_head.html`), so other pages do not download it.
Display equations scroll sideways on narrow screens (`math.css`); post tables
and wide SVG figures do the same via `tables.css` and `media.css`.

## Security notes

- **No raw HTML in Markdown.** `markup.goldmark.renderer.unsafe` stays `false`,
  so a pasted `<script>` in a post is shown as text, not executed.
- **Content-Security-Policy** in `layouts/_partials/head.html`. Only this
  origin may load scripts, fonts, images and connections; `object-src` is
  `none`. GitHub Pages cannot send HTTP headers, so the policy is a `<meta>`
  tag — it must stay near the top of `<head>`.
- **No inline JavaScript.** PaperMod ships scripts inline; this repo moves them
  to `/js/main.js` and `/js/theme-init.js` so the CSP can forbid inline code
  entirely. That is why those two layout files are copies of the theme's: when
  you update the theme, check whether upstream changed them.
- **Theme is pinned.** `git submodule status` shows the exact commit. Update
  it deliberately (`git -C themes/PaperMod fetch && git -C themes/PaperMod
  checkout <new-commit> && git add themes/PaperMod`) and preview before
  pushing.
- **Actions are pinned to commit SHAs**, not tags, and Hugo is downloaded with
  a verified SHA-256 checksum.
- **No third-party anything**: no analytics, no CDN, no external fonts, no
  embeds. Check with the browser DevTools Network tab if you add something.
- **Never commit secrets.** `.gitignore` covers `.env*`, `*.key`, `*.pem`.
  Before publishing, this repo was scanned with `gitleaks`.
- **Photos.** Strip EXIF (location) data first — e.g. `exiftool -all= photo.jpg`.

## GitHub settings to turn on once (web UI)

1. **Settings → Pages → Source: GitHub Actions.**
2. **Settings → Pages → Enforce HTTPS** (tick it).
3. **Settings → Code security:** secret scanning, push protection, Dependabot
   alerts — all on.
4. **Settings → Branches → Add branch protection rule** for `main`:
   block force pushes, and ideally require a pull request.
5. **Account → Settings → Password and authentication:** two-factor
   authentication on.

## Updating the theme

```bash
git -C themes/PaperMod fetch --depth=1 origin master
git -C themes/PaperMod checkout <commit>
git -C themes/PaperMod rev-parse HEAD   # record this in the commit message
git add themes/PaperMod && git commit -m "theme: update PaperMod to <commit>"
```

Or merge the monthly Dependabot pull request — but preview it first, and diff
`themes/PaperMod/layouts/_partials/head.html` against
`layouts/_partials/head.html`, since our copy must keep the CSP and the
externalised scripts.
