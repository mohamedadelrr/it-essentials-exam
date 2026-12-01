# IT Essentials — لجان الامتحان

Student-facing lookup page for the IT Essentials exam: a student types their
academic number and gets a card with name, committee, hall, seat and a QR code
for the door.

Static site. Plain HTML, CSS and JS — no build step, no CDN, no framework.

```
index.html
style.css
app.js            ← search, card rendering, QR
data.js           ← generated from the student sheet
qrcode.min.js     ← vendored, MIT (Kazuhiko Arase, v1.4.4)
plex-*.woff2      ← IBM Plex Sans Arabic subsets, OFL, self-hosted
university.png  faculty.png  department.png  favicon.svg
robots.txt        ← no crawling; the page also carries a noindex meta tag
licenses.txt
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

For example `1234567|101`, or `1234567|واحة 1` for a committee with an Arabic
name (1234567 is a placeholder, not a real student).

- Plain UTF-8 bytes, no padding, no spaces around the pipe.
- Committee is the committee label from the sheet, which can be Arabic
  (`واحة 1`) — the proctor app must decode the QR as UTF-8.
- The proctor app should split on the first `|`: everything before is the
  academic number, everything after is the committee to compare against the
  committee the proctor is scanning for.

## Notes

- Student search accepts Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) and Latin digits;
  spaces and dashes are ignored.
- Deep link: `?id=<academic number>` opens the page with that card already
  shown, which is handy for sharing a link or testing.
- The card has a print stylesheet — the "طباعة البطاقة" button prints the card
  on A4 without the form or the footer.
- Fonts and the QR library are self-hosted, so the page works on a weak
  connection and needs no external requests.
- The page is `noindex` and `robots.txt` disallows crawling: it is shared by
  link, not published to search engines.

## Licenses

- `qrcode.min.js` — qrcode-generator, MIT.
- `plex-*.woff2` — IBM Plex Sans Arabic, SIL Open Font License 1.1.

See `licenses.txt`.
