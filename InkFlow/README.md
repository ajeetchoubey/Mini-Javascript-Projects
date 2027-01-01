# InkFlow

[Open InkFlow on GitHub Pages](https://ajeetchoubey.github.io/inkflow/)

A browser-based handwriting studio. Choose a style, shuffle its seed, set ink and paper, then download a file. Text stays in the browser. Reloading clears edits.

- **Image** exports a 1440 px wide PNG. Choose Clear for transparent paper and turn off Doodles for plain lettering.
- **Notebook** wraps text and exports all pages in one A4 PDF. Each page is a raster image.
- **Animation** draws the pen paths in sequence at 1280 × 720. The browser chooses MP4 or WebM via MediaRecorder. Recording takes place in real time. Keep the tab active until it finishes.

## Run locally

Run `python3 -m http.server 8080 --directory dist` from this directory and open http://localhost:8080/. There are no runtime packages or API keys. Serve the contents of dist over HTTPS for offline caching after the first successful load.

Run `node test.mjs` with Node.js 22.12+ to check letter generation and page layout.

## How it works

The model is adapted from the NumPy handwriting snippet supplied for this project. Its 1,960 printable bytes encode 3,920 weights. The JavaScript implementation uses a different seeded random number generator, so a given seed can look different from the Python output. The network generates English letters and digits. Common punctuation uses custom paths. Other symbols use system fonts and complex scripts may not join correctly.

The renderer preserves pen lifts and tracks distance along each path for playback. PNG, PDF and video exports use the same drawing routine. The editor accepts up to 4,000 UTF-16 code units, 80 pages, or a PNG height of 10,000 pixels.
