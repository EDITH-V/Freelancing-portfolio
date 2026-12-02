# Vignesh — Portfolio

A static, dependency-light portfolio (HTML + CSS + vanilla JS). Hosts anywhere, GitHub Pages included.

## Run locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173.

## Before you publish

1. **Contact details**: edit the `CONTACT` object at the top of `js/main.js`. Any channel left empty is hidden automatically. Email and WhatsApp are set; Instagram and LinkedIn are empty.
2. **Social preview**: `assets/og.jpg` is a render of the hero. Once the site has a domain, change `og:image` in `index.html` to an absolute URL.

## Structure

| Path | What it is |
| --- | --- |
| `css/tokens.css` | The design system: colour, type scale, spacing, radius, motion tokens, plus shared components (eyebrow, buttons, tags, device frames, reveal primitives) |
| `css/main.css` | Section styles. Uses only the tokens. |
| `js/mosaic.js` | Canvas engine. The wordmark shatters into its own letters, which re-form as one illustration per service. |
| `js/main.js` | Loader, smooth scroll (Lenis), pinned case-study stages, background colour shifts, header tone, menu, reveals |
| `assets/work/` | Screenshots of each project in WebP (`-d-` desktop, `-m-` mobile) |
| `assets/vendor/lenis.min.js` | Smooth-scroll library, vendored |

## Adding a case study

Copy one `<article class="proj">` block in `index.html`, then change:

- its `style` colours (`--bg`, `--fg`, `--fg-2`, `--accent`)
- `data-tone` (`dark`, `light` or `orange`), which sets the header colour
- the copy and the images

Add a matching card to `.index__grid` and a link in the menu. Projects pin on screens at least 1024px wide and 600px tall. On smaller screens they stack and scroll normally.
