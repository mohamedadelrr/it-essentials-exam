# IT Essentials — لجان الامتحان

Student-facing lookup page for the IT Essentials exam: a student types their
academic number and gets a card with name, committee, hall, seat and a QR code
for the door.

Static site. Plain HTML, CSS and JS — no build step, no CDN, no framework.

```
index.html
assets/
  css/style.css
  js/data.js          ← generated from the student sheet
  js/app.js
  js/qrcode.min.js    ← vendored, MIT (Kazuhiko Arase, v1.4.4)
  fonts/*.woff2       ← IBM Plex Sans Arabic subsets, OFL, self-hosted
  img/                ← university / faculty / department logos, favicon
licenses/
scripts/build-data.py
```

## Preview locally

Open a server, not the file directly:

```
cd it-essentials
python3 -m http.server 8000
```

Then http://localhost:8000

Opening `index.html` straight from disk works too, but Chrome blocks the
self-hosted fonts over `file://` (CORS), so it falls back to system fonts.
Everything else — data, search, QR — works offline either way.

## Publish on GitHub Pages

1. Create a new repository (public, or private with Pages enabled).
2. Push the contents of this folder to the default branch, so `index.html`
   sits at the repository root.
3. Repo → Settings → Pages → Source: *Deploy from a branch* → Branch `main`,
   folder `/ (root)` → Save.
4. Wait for the build, then open `https://<user>.github.io/<repo>/`.

All asset paths are relative, so a project site under `/<repo>/` works as-is.

## Updating the data

1. Export the sheet to JSON in the same shape as the original export
   (`course`, `committees[]`, `students[]`).
2. Rebuild the data file:

```
python3 scripts/build-data.py path/to/students.json
```

The script rejects duplicate academic numbers.

## The QR payload

Each QR contains exactly:

```
<academic number>|<committee>
```

Examples: `2620001|101`, `2520694|واحة 1`

- Plain UTF-8 bytes, no padding, no spaces around the pipe.
- Committee is the committee label from the sheet, which can be Arabic
  (`واحة 1`) — the proctor app must decode the QR as UTF-8.
- The proctor app should split on the first `|`: everything before is the
  academic number, everything after is the committee to compare against the
  committee the proctor is scanning for.

## Notes

- Student search accepts Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) and Latin digits;
  spaces and dashes are ignored.
- Deep link: `?id=2620001` opens the page with that card already shown, which
  is handy for sharing a link or testing.
- The card has a print stylesheet — the "طباعة البطاقة" button prints the card
  without the form or the footer.
- Fonts and QR library are self-hosted, so the page works on a weak connection
  and needs no external requests.

## Licenses

- `assets/js/qrcode.min.js` — qrcode-generator, MIT. See `licenses/`.
- `assets/fonts/*` — IBM Plex Sans Arabic, SIL Open Font License 1.1.
  See `licenses/`.
