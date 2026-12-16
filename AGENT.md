# KitsuNexus — Instructions for every AI assistant

The one set of rules for any AI working in this repo (Claude, Codex, Gemini, Copilot or another), whoever is using it
(NekoSuneVR, FumikoEcho, etc.). **Change rules in this file only.** The files below exist because each
tool opens its own file name first, and they only point here:

| File | Read by |
|---|---|
| `CLAUDE.md` | Claude Code |
| `AGENTS.md` | Codex, Cursor, Windsurf, Zed, Jules, Junie, Roo Code, Amp, Warp, opencode and most other tools |
| `CODEX.md` | Codex, when pointed at it by name |
| `GEMINI.md` | Gemini CLI |
| `.github/copilot-instructions.md` | GitHub Copilot |
| `.aider.conf.yml` | Aider |

If a new tool needs its own file, add a short pointer like these and a row here.

## Start here: which job is this?

Any AI can do either job. It depends on the request, not on which AI you are.

| You were asked to… | Follow |
|---|---|
| Change code, fix a bug, edit docs, review | Every section except "Icons and images" |
| Make or change an icon or image | "Icons and images", plus the security and git sections |
| Both, e.g. a new tab that needs an icon | Everything. If you can't make images, add the icon to [docs/TODO-ICONS.md](docs/TODO-ICONS.md) with a subject prompt, so an AI that can picks it up. |

Before finishing, whichever job it was: look at what you changed, update the matching list (TODO/DONE
and CHANGELOG for code, TODO-ICONS for icons), and say what you could not check.

## Always keep these three in sync

1. **[TODO.md](TODO.md)** — as soon as a feature/fix discussed or implemented in the session is
   actually done, check it off (`[ ]` → `[x]`, or `[~]` if only partially done) or add a new line
   for it if it isn't tracked yet. Do this as you go, not just at the end. Finished (`[x]`) items
   don't stay in TODO.md: move them to **[DONE.md](DONE.md)** under the same heading. `[ ]` and
   `[~]` items stay.
2. **[CHANGELOG.md](CHANGELOG.md)** — every notable change (feature, fix, removal) made during a
   session gets an entry under `## Unreleased` at the top, in the same style as existing entries:
   a bold one-line summary, then a short paragraph explaining root cause/behavior for fixes, or
   what the feature does for additions. Group under `### Added` / `### Fixed` / `### Removed` /
   `### Known issues` as appropriate. Do this per change, not batched at the end of a long session.
3. **`package.json` `version`** — do **NOT** bump this on every change. Only bump it when the
   user says the branch/session is done and says a variant of **"commit and push"** (i.e. all
   fixes/features for this round are finished and ready to ship). At that point:
   - Bump `version` in `package.json` (patch bump, e.g. `1.0.59` → `1.0.60`, unless told otherwise).
   - Move the `## Unreleased` changelog entries into a new `## [x.y.z] - YYYY-MM-DD` section
     (use today's actual date), leaving `## Unreleased` empty above it for the next round.
   - Then commit and push as instructed.

**New text in the interface:** add a new label or button text in `index.html` to all 11 files in
`modules/i18n/phrases/` (key: the exact English text, without a leading icon). Text that is missing there just
stays English. A sentence with bold text, links or code inside is one phrase with numbered gaps (`Click {1} to
save.`). Fixed text set from `renderer.js` goes through `tl('…')`, with named gaps for whatever varies (`tl('Delete {name}?', { name })`); never compare the page's text with an English
literal, and never wrap CSS values or anything that is sent out.

**On a release branch that isn't merged yet** (e.g. `release/1.0.86`), everything stays in that version:
write changelog entries straight into its `## [x.y.z]` section instead of `## Unreleased`, and don't bump
the version.

## Always be looking for bugs, UI issues, and crashes

Don't limit review to the specific lines being touched. Whenever working in a file or feature
area:
- Actively look for bugs, broken UI/layout, and anything that could crash the app — not just the
  thing you were asked to fix.
- Double-check the app still works as expected after a change (relevant tab/feature loads,
  no console errors, no obvious regression) — don't just assume the edit is correct because it
  compiles.
- If you find something wrong that's out of scope for the current task, don't silently ignore it
  and don't silently fix it as a surprise side-quest either — add it to [TODO.md](TODO.md) so it's
  tracked, and say so.

## Always check for malicious code before adding dependencies or files

Before adding a new npm package, or any external file/script/snippet from outside the repo, check
it for malware/backdoors/supply-chain risk first:
- New npm packages: check for typosquatting (name close to a popular package), a suspiciously
  recent publish date with high version numbers, obfuscated/minified postinstall scripts, or a
  maintainer/publish history that doesn't match the package's popularity. Prefer well-known,
  widely-used packages over obscure ones that do the same thing.
- Any external file or code snippet being pulled into the repo: read it before adding it — don't
  paste in obfuscated code, unexplained base64 blobs, or scripts that phone home, without
  understanding what they do first. This includes images: no scripts inside SVGs you didn't write.
- If anything looks suspicious, stop and flag it to the user instead of adding it.

## Git workflow

- **Always `git pull` first** before starting work in a session, so changes are based on the
  latest `main` (FumikoEcho and NekoSuneVR both push to this repo — don't work from a stale copy).
- **Always `git fetch` from [NekoSuneProjects/KitsuNexus](https://github.com/NekoSuneProjects/KitsuNexus)
  for whatever branch you're currently on**, not just `main` — if working on a feature/fix branch,
  fetch and sync that branch with its remote counterpart too before continuing, so you're never
  working against stale state on any branch.
- **Always test the code before pushing anything to GitHub** — run/launch the app and exercise the
  affected feature(s), and check for obvious errors, not just that it compiles. Don't push
  untested changes.
- **Only tag for an actual version release, never otherwise.** `.github/workflows/build.yml`
  is started manually and can create a missing `vX.Y.Z` release tag from its version
  input. Pushing a tag does not start a build by itself. Don't create tags for
  docs commits or mid-session fixes.
- **Always open a Pull Request** to [NekoSuneProjects/KitsuNexus](https://github.com/NekoSuneProjects/KitsuNexus)
  for the changes, rather than just committing/pushing straight to `main` with nothing to review.
  Every PR must have a real description of what changed and why — **never leave the PR description
  blank**.

## Icons and images

For any AI that can make images or write SVG (Codex, Gemini, ChatGPT, Claude for SVG, …).

**Can't make images?** Don't add a placeholder or a file that only looks finished. Write the subject
prompt in [docs/TODO-ICONS.md](docs/TODO-ICONS.md) instead.

**Sidebar icon format**
- File: `assets/icons/<tab>.png`, 256×256 px, transparent background. `<tab>` is the button's `data-tab` in
  `index.html`. `<tab>.svg` also works; PNG is tried first, so don't leave both.
- Solid white (#FFFFFF) flat line icon. No background shape, shadow, text or logos.
- The app picks the file up on the next start, with no code change. Without a file it shows the emoji.

**Prompt** — use this exact text for every icon so the set matches, and add only the subject at the end:

> Minimal flat line icon, single solid white color (#FFFFFF) on a fully transparent
> background, centered, thick rounded strokes, consistent 2px-equivalent stroke weight,
> no text, no drop shadow, no background shape, 256×256, modern UI app icon style. Subject:

**Steps**
1. Find the subject: the table in [assets/icons/README.md](assets/icons/README.md), or the open list in
   [docs/TODO-ICONS.md](docs/TODO-ICONS.md).
2. Make the icon and save it to the place given in the request, or `assets/icons/` if none was given. If it's
   unclear which tab or feature it's for, ask instead of guessing a file name.
3. Check the real file: right size, really transparent (not a drawn checkerboard or a white box), readable at
   about 20 px on a dark background, and matching its neighbours. SVGs must have no scripts and no links to
   outside files.
4. Update the table in `assets/icons/README.md` and check the item off in `docs/TODO-ICONS.md`. If it was the
   last missing piece of something in `TODO.md`, finish that item there too.

**Other images** (screenshots, banners, artwork): use the size and place in the request, don't use other
people's artwork or logos without permission, and never include real account names or keys.

`docs/TODO-ICONS.md` is for icons and images only. Add a line as soon as a new icon is needed, and don't list
one that already exists.
