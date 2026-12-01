# IT Essentials — exam committee lookup

Static page for students of the IT Department, Faculty of Industry and Energy Technology,
Borg El Arab Technological University: enter an academic number, get your committee, hall,
seat and an attendance QR code you can print.

The page holds **no student data**. Every search asks the department endpoint for that one
student and renders only what comes back. There is no roster file in this repository, and
there must never be one.

## Files

```
index.html        markup + templates (card, missing, loading, error)
style.css         design system, mobile-first, RTL
app.js            lookup logic, endpoint config, QR rendering
qrcode.min.js     qrcode-generator (MIT), vendored, no CDN
robots.txt        disallow all crawlers
licenses.txt      third-party notices (qrcode-generator, IBM Plex Sans Arabic)
favicon.svg
university.png    جامعة برج العرب التكنولوجية
faculty.png       كلية تكنولوجيا الصناعة والطاقة
department.png    قسم تكنولوجيا المعلومات
plex-*.woff2      IBM Plex Sans Arabic / Latin, self-hosted
```

No build step, no dependencies to install, no framework. Open `index.html` from a web
server and it works.

## Endpoint

Set one value at the top of `app.js`:

```js
var CONFIG = {
  endpoint: 'https://script.google.com/macros/s/.../exec',  // the Apps Script web-app URL
  transport: 'fetch',  // 'fetch' normally; 'jsonp' only if CORS cannot be enabled
  timeoutMs: 12000
};
```

The page calls it as `GET <endpoint>?api=student&acn=<academic number>` and expects JSON for
one student. These shapes are all accepted:

```json
{ "found": true, "student": { "acn": "1234567", "name": "...", "committee": "101", "hall": "قاعة 3", "seat": 12 } }
{ "data": { "name": "...", "committee": "101", "hall": "قاعة 3", "seat": 12 } }
[ { "name": "...", "committee": "101", "hall": "قاعة 3", "seat": 12 } ]
```

`found: false`, an empty array, or a body without a `name` all render the "not found" panel.
A non-2xx status or a timeout renders the error panel with a retry button. Arabic field names
(`الاسم`, `اللجنة`, `القاعة`, `المقعد`) are also read, in case the sheet columns come back
that way.

For testing without touching `app.js`, pass another endpoint in the URL:
`index.html?endpoint=https://script.google.com/.../exec&id=1234567`.

If the endpoint cannot send CORS headers, either deploy the Apps Script with
`Access-Control-Allow-Origin: *` or set `transport: 'jsonp'` (the page already falls back to
JSONP on a transport error, and the endpoint must then answer a `callback` parameter).

## QR payload

Exactly `<academic number>|<committee>`, UTF-8:

```
1234567|101
1234567|واحة 1
```

The committee may be Arabic; `app.js` forces the QR library to encode UTF-8 so Arabic
survives. The scanner must decode the string as UTF-8 and split on the first `|`.

## Printing

`طباعة البطاقة` calls `window.print()`. The print stylesheet sets `@page { size: A4 }` with
14 mm margins, keeps the card under 150 mm wide, and hides the form, actions and footer, so
one student gets one clean A4 page.

## Deploying

The layout is flat on purpose: every file sits at the repository root, so GitHub Pages
serves the site at the repository root with no path juggling.

1. Push these files to the repository root.
2. Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Open the published URL, search a real academic number, and check the QR scans.

The page carries `noindex, nofollow, noarchive` and `robots.txt` disallows everything, so it
stays out of search results. The URL is still public to anyone who has it: keep the endpoint
answering one student per request, never a range.

## Placeholder data

`1234567` appears in this README and in test URLs as a shape example only. It is not a
student.
