# InkFlow

[Open InkFlow on GitHub Pages](https://ajeetchoubey.github.io/inkflow/)

A browser-based handwriting studio. Choose a style, shuffle its seed, set ink and paper, then download a file. Text stays in the browser. Reloading clears edits.

- **Image** exports a 1440 px wide PNG. Choose Clear for transparent paper and turn off Doodles for plain lettering.
- **Notebook** wraps text and exports all pages in one A4 PDF. Each page is a raster image.
- **Animation** draws the pen paths in sequence at 1280 × 720 or 720 × 1280. The browser chooses MP4 or WebM via MediaRecorder. Recording takes place in real time. Keep the tab active until it finishes.

## Scan sheet · v0.3

Select **Scan sheet** to download an English or Hindi A4 template. Write with a dark pen in any of the boxes, leaving the borders and registration squares clear. Photograph the whole page in even light. On mobile, Take photo requests the rear camera where supported. Upload image also accepts an existing image. Review the extracted paths, deselect errors and select existing letters only if you want to overwrite them. Saving enables personal samples. Use Drawing pad to replace or delete individual letters.

The scanner registers the corners and alphabet marks, corrects perspective, thresholds each cell and traces a thinned centreline. Stroke order is estimated. It cannot infer unseen glyphs or read arbitrary notebooks. English covers A–Z, a–z and digits. Hindi covers 44 basic letters and 10 digits. Draw additional combinations in the pad. Photos stay in memory and selected strokes use the same local store as manual samples.

For browser regression checks, serve dist on port 8030, then run `python check.py` with Playwright Chromium, Pillow, pdftoppm, DejaVu Sans and Noto Sans Devanagari installed. Set CHROMIUM to a browser executable if needed. The tests use synthetic filled sheets and do not exercise a hardware camera.

## My handwriting

Choose **Drawing pad**, enter a letter or word, draw it in the pad and save. Type the same text to reuse the strokes in the preview and exports. Store up to 160 samples. A whole word wins over its letters. English is case sensitive. Save कि separately from क. Unsampled text uses the selected renderer. Each sample is normalized to the page size, preserving stroke order.

Samples persist in local storage for this browser profile and origin. Other people using that profile can see them. Avoid storing signatures or sensitive text. Select a saved entry to replace or delete it. Clearing site data removes all samples.

## Hindi handwriting

[Try the Hindi example](https://ajeetchoubey.github.io/inkflow/?lang=hi) or type Hindi into the editor. Choose **Match my writing** and draw क to apply the closest of 288 samples. Use **Shuffle** for another variation. The sketch stays in memory and is cleared when you close the pad.

Choose **Handwritten** for Akshar v0.2 or **Classic** for the original atlas. See [Akshar](akshar/) for the Devanagari stroke renderer, model training, evaluation and rebuild instructions.

## Voice lessons

Use **Add narration** to record or import a clip up to three minutes and 48 MiB. Pick English or Hindi, transcribe, review and apply. The audio is held locally until removal or reload. When sharing typed text with others, remember that an attached narration track keeps the original speech even if you edit the transcript.

- TinyASR v10 runs single-threaded in a dedicated Web Worker. The first request downloads the engine, Silero VAD and the language pack (about 35–37 MB total) from GitHub. Assets are pinned to [the upstream revision](https://github.com/dkaraush/tinyasr/tree/caecfc07cc1ebc5cc13337642ae7641c56455a6d), verified against SHA-256 digests and cached when storage permits. Clearing site data removes cached models.
- Audio is resampled to mono 16 kHz for recognition. Preview and export use the original decoded audio. Each recognized start time anchors a word to the corresponding pen paths. Text edits keep matching word anchors and interpolate the rest. Review names, numbers and mixed-language speech. Akshar maps each supported Hindi word to its own timed sequence of strokes.
- Animation mode offers paper, green and dark boards, animated keyword highlighting or underlining, a stick teacher and an editable three-step diagram. Use automatic keyword scoring or enter individual words separated by commas. Narrated export stays at normal speed and may use WebM when MP4 with audio is unavailable.
- Use a modern browser with WebAssembly SIMD, DecompressionStream, Web Audio and MediaRecorder. HTTPS or localhost is needed for microphone capture. Close or cancel transcription to terminate the worker.
- [TinyASR](https://github.com/dkaraush/tinyasr) and the speech models are distributed under [Apache 2.0](dist/tinyasr-license.txt). [Silero VAD](https://github.com/snakers4/silero-vad) uses the [MIT license](dist/silero-license.txt).

## Run locally

Run `python3 -m http.server 8080 --directory dist` from this directory and open http://localhost:8080/. There are no runtime packages or API keys. Serve the contents of dist over HTTPS for offline caching after the first successful load.

Run `node test.mjs` with Node.js 22.12+ to check letter generation and page layout.

## How it works

The English model is adapted from [Tiny Handwriting Diffusion](https://github.com/shaunikm/tiny-handwriting-diffusion). See [credits and licenses](dist/akshar-credits.txt). Its 1,960 printable bytes encode 3,920 weights. The JavaScript implementation uses a different seeded random number generator, so a given seed can look different from the Python output. The network generates English letters and digits. Common punctuation uses custom paths. Other symbols use system fonts and complex scripts may not join correctly.

The renderer preserves pen lifts and tracks distance along each path for playback. PNG, PDF and video exports use the same drawing routine. The editor accepts up to 4,000 UTF-16 code units, 80 pages, or a PNG height of 10,000 pixels.
