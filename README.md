# dangalcan-landing

The personal landing page of Daniel Galván Cancio (Dangalcan).

It is a hand-written static site with no framework, no build step and no dependencies.
GitHub Pages serves the files exactly as they are in this repository.

```
index.html                  the page, semantic markup only (no style="")
privacy/index.html          the privacy policy, linked from the footer
404.html                    the page GitHub Pages shows for a missing address
robots.txt, sitemap.xml     for search engines, list every page in the sitemap
favicon.svg                 the "D" mark, the glyph drawn as a path
apple-touch-icon.png        the home screen icon (180 x 180)
assets/css/tokens.css       palette, font, type scale, spacing and the cascade layer order
assets/css/base.css         reset, page background, the shared primitives (.section, .cmd) and the typing and printing
assets/css/components.css   one block per area of the page, in page order, BEM class names
assets/js/site.js           the entry point, wires everything below to the page
assets/js/motion.js         one clock for all the movement, and the pause
assets/js/screen.js         a terminal screen on a canvas, and the tracing of pictures with characters
assets/js/looks.js          the styles of the screens, read from tokens.css
assets/js/portrait.js       the portrait of the home section
assets/js/stage.js          the screen next to the projects
assets/js/demos.js          what that screen shows, one small program per project
assets/js/banner.js         the greeting of the contact section
assets/js/shell.js          the shell that opens from the status bar
assets/fonts/               JetBrains Mono, latin subset, self-hosted, with its licence (SIL OFL 1.1)
assets/img/portrait.*       the picture the portrait is traced from, AVIF and WebP with the JPEG as fallback
assets/img/og.png           the share image shown in link previews (1200 x 630)
scripts/check.sh            static checks, run by CI before every deploy
tests/                      browser tests, with Playwright, the only part of the repository with a dependency
scripts/og/                 og.html and icon.html, the sources of the share image and the touch icon, and render.ps1
.github/workflows/pages.yml deploy to GitHub Pages on every push to master
.github/workflows/browsers.yml  the browser tests, on every pull request
.github/workflows/links.yml weekly check of every link on the site
```

## The idea

The page is a terminal session. Each section heading is a command and what follows is its
output, the menu is the status line of tmux, and `shell >_` in that line opens a small shell that
reads the page. Everything is set in JetBrains Mono, in ink on cream, with lime as the only
colour.

The pictures are screens of characters painted on a `<canvas>`. Each project has its own, a small
simulation of what the project does, and the lunar lander can be flown by hand.

## Working on it

There is nothing to install, but the scripts are ES modules, which browsers do not load from
`file://`, so serve the directory.

```bash
python -m http.server 8777
```

Then open <http://127.0.0.1:8777>. Before pushing, run the same checks CI runs.

```bash
bash scripts/check.sh
```

They make sure every page is published and every file a page, the sitemap or the stylesheets
reference exists, that nothing loads from a third-party origin, that every page carries the
Content Security Policy, and that there are no inline styles or placeholder links.

## Testing in browsers

`tests/` opens the site in Chromium, Firefox and WebKit, the engine of Safari, and in an emulated
Pixel and iPhone. The tests load every page and look for errors and sideways scrolling, check that
each animation is drawn and moves, fly the lander, use the shell and the pause button, and read the
page with reduced motion and without JavaScript. They look at behaviour and not at pixels, because
everything moves.

`.github/workflows/browsers.yml` runs them on every pull request. Its reports, under *Artifacts* on
the page of the run, have a picture of every section in every browser. WebKit runs on Linux and on
macOS. GitHub is sometimes short of macOS machines and cancels that job before it starts, and then
WebKit on Linux passing is enough to merge.

To run the tests locally, with Node installed:

```bash
cd tests
npm ci
npx playwright install
npx playwright test
```

`npx playwright test --project=firefox` runs a single browser. An emulated iPhone is WebKit with the
size and touch of a phone, which is close to Safari but not the same, so a big change still deserves
a look on a real one. New projects go in the `PROJECTS` list at the top of `tests/site.spec.js`.

## How the CSS is organised

The three stylesheets share four cascade layers, declared at the top of `tokens.css` in this
order `tokens, base, components, utilities`. A later layer always wins over an earlier one,
whatever the selector, so a component can restyle a primitive without `!important`.

- **Tokens first.** Every colour, type size and spacing value is a custom property in
  `tokens.css`. Components read them and never hard-code their own, and so do the character
  screens, through `looks.js`.
- **Primitives in `base.css`.** `.section` gives the vertical rhythm, with `--alt` and `--ink`
  modifiers. `.cmd` is the prompt that heads a section. `.out` marks output that is printed line
  by line when it comes into view.
- **Components in `components.css`.** One block per area of the page, in the order they
  appear. Styles are mobile first and each block carries its desktop rules in a nested
  `@media (width > 900px)`.
- **Lime needs ink.** `--accent` cannot be read on cream. It is a background with ink text on it,
  or text on ink.

## Common changes

**Add or change a project.** In `index.html`, copy one `<article class="project">` and change its
`id`, link, title, text and facts. The `id` is also its file name in the shell. `data-note` is the
line under the screen and `data-demo` is the name of its animation.

**Write an animation.** Add a function to `assets/js/demos.js` and its name to `demos` at the end
of the file. It gets the screen and returns `frame(seconds, pointer)`, which moves things on and
draws the whole screen with `put`, `text`, `box`, `column`, `dot` and `stroke`. Read the size from
`screen.cols` and `screen.rows`, since a phone has about 50 columns and a desktop about 100. The
function is called again when the size changes.

**Change the palette, font or spacing.** Edit `tokens.css`. The font has to be monospaced and
variable in weight, because the letters of the name change weight without moving. To replace it,
drop the new `woff2` into `assets/fonts/`, add its licence, and update the `@font-face` block, the
preloads in the pages and `FAMILY` in `screen.js`. Characters are taken to be 0.6em wide.

**Change the share image or the touch icon.** Edit `scripts/og/og.html` or
`scripts/og/icon.html` and run `.\scripts\og\render.ps1` from PowerShell. It renders both pages
with Edge, to `assets/img/og.png` at 1200 x 630 and `apple-touch-icon.png` at 180 x 180, then
shrinks the PNG to a 128 colour palette if Python with Pillow is installed. LinkedIn caches
previews, so after a change its Post Inspector can force a refresh.

**Change the portrait.** Replace `assets/img/portrait.jpg` and make its AVIF and WebP copies,
for example with Pillow (`Image.open(...).convert('L').save('portrait.avif', quality=60)`, and
the same for `portrait.webp` with `quality=78`). Pictures with strong contrast trace best. The part
that is used and the position of the sunglasses are at the top of `assets/js/portrait.js`.

**Change the domain.** The site URL is written in the `<head>` of `index.html` (the canonical
link, the `og:` tags and the JSON-LD block), in the `<head>` of `privacy/index.html`, in
`robots.txt` and in `sitemap.xml`. Change them together, `grep -rn dangalcan.com` finds them all.
Link previews and sitemaps need absolute URLs, so they cannot be relative.

**Keep every claim backed.** Awards and publications link to a public source, such as the
handle of a paper or a DOI. A new claim gets its link at the same time it is added.

**Add a section.** Use `<section class="section" id="...">` with a `.cmd` heading inside, add its
block to `components.css` in page order, link it from `.bar__windows` in the three pages if it
should be in the menu, and add its `id` to `sections` in `assets/js/shell.js`.

**Add a page.** Put it in its own folder as `index.html`, copy the `<head>` of
`privacy/index.html` (with the Content Security Policy), add the folder to the copy step in
`.github/workflows/pages.yml` and a `<url>` to `sitemap.xml`. `check.sh` fails until the
folder is in the copy step. `404.html` is the one page with root-relative URLs (`/assets/...`),
because GitHub Pages serves it at whatever address was missing.

## Deploying

`.github/workflows/pages.yml` runs `scripts/check.sh` on every push to `master`, copies the
site files into `_site/`, and publishes that to GitHub Pages. Its copy step is the one list of
what gets published. The README, the scripts and the workflows are not.

`.github/workflows/links.yml` checks every link on the site each Monday and fails if one is
broken. LinkedIn is left out because it rejects automated requests.

One-time setup in the repository is *Settings > Pages > Source = GitHub Actions*.
`workflow_dispatch` re-runs the same deploy by hand.

The site is served at **https://dangalcan.com**, a custom domain set in
*Settings > Pages > Custom domain*. The DNS lives at Porkbun, with four `A` records for the
apex pointing at GitHub Pages (`185.199.108.153` to `185.199.111.153`) and a `CNAME` from
`www` to `dangalcan.github.io`. With the GitHub Actions source the domain comes from the
settings, so the `CNAME` file in the repository is not needed for the deploy.

The pages link their assets with relative URLs, so they also work under a project path. Only
the link-preview tags, `robots.txt`, `sitemap.xml` and `404.html` use absolute addresses, see
*Change the domain* and *Add a page*.

## Conventions worth keeping

- **No invented numbers.** Every figure on the page has a record behind it, either GitHub
  (repositories, account age) or a public result (the ETSII award, the CERN challenge).
  If a number cannot be checked, it does not go on the page.
- **The font is vendored.** No Google Fonts request and no third-party origin. The check
  script fails the deploy if one appears, and the Content Security Policy in every page makes
  the browser refuse one too.
- **No inline styles.** Every visual decision lives in the stylesheets, so a change in one
  place reaches the whole page.
- **Plain prose.** Text on the page avoids em dashes, semicolons and colons.
- **Everything degrades.** With JavaScript off the page reads in full, the portrait is the picture
  itself and the screens are not there. With `prefers-reduced-motion` nothing moves and each screen
  is a still. The button in the status bar pauses and resumes everything.
- **Accessible by keyboard.** A skip link comes first, the shell gives the focus back when it
  closes, and what is only decoration, such as the prompts and the screens, is hidden from screen
  readers. Each `.cmd` heading carries its plain name in an `.unseen` span.

## Licence

The bundled font is SIL OFL 1.1, and its licence text travels with it in `assets/fonts/`.
