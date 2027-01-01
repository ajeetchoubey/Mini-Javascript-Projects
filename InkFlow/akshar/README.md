# Akshar • Tiny Devanagari diffusion

[Write in Hindi](https://ajeetchoubey.github.io/inkflow/?lang=hi) · [JavaScript renderer](../dist/akshar.js) · [Drawing pad](../dist/match.js) · [Attribution](../dist/akshar-credits.txt)

## v0.2 Handwritten

The [shape generator](../dist/glyphs.js) models 33 consonants, क्ष, त्र, ज्ञ and ten Devanagari digits. It can produce pen paths for these 46 classes independently. InkFlow still uses the Kalam atlas for placement, spacing, vowel marks and additional shapes. Choose Classic to use atlas paths throughout. The separate [personal writing pad](../dist/personal.js) replays user-drawn paths for matching text without retraining.

[prepare.py](prepare.py) preserves the official train/test split. [fit.py](fit.py) ranks all 78,200 training images and aligns 12,480 examples using optical flow. For 35 classes it uses the closest 300 to the class center. For 11 classes it uses 180 neighbors of a manually chosen reference rank to keep a consistent writing variant. [vectorize.py](vectorize.py) traces the aligned mean and learns five principal modes of displacement per class. Each generated character combines the modes using the page style, local style and seeded noise. The 13,800 test images were excluded from shape fitting. No reading accuracy benchmark is claimed. Review unfamiliar letter forms and digits before printing.

Akshar uses a six-dimensional diffusion model for style. The model learned the joint distribution of normalized character measurements. The stroke paths and their order come from geometry. The original images contain no pen timing.

## Use outside InkFlow

Serve the six files **akshar.js**, **style-model.js**, **akshar.txt**, **glyphs.js**, **glyphs.txt** and **akshar-credits.txt** from the same folder over HTTPS or localhost. In an ES module, load the atlas once and create a pen for the page.

```js
import {loadAkshar, aksharWriter} from './akshar.js';
import {loadGlyphs} from './glyphs.js';
await loadGlyphs(await (await fetch('./glyphs.txt')).text());
await loadAkshar(await (await fetch('./akshar.txt')).text());
const pen = aksharWriter(6, 0); // Seed, then style index 0–2
const parts = pen('शिक्षा', 0, 240); // Run, position and line width
for (const part of parts ?? []) {
  console.log(part.width, part.weight, part.paths);
}
```

Each part has an advance width, a thickness multiplier and ordered polylines in baseline-relative coordinates. Scale by text size divided by 20. Each line starts with a pen lift. Supply a single Devanagari run per call. A null result tells the caller to use normal script shaping for the entire run. InkFlow splits mixed text into runs, retains a single speech anchor per whitespace token, and falls back for unlisted conjuncts, explicit joiners or unsupported marks.

## Style training and evaluation

[train.py](train.py) reads the official UCI split of the [Devanagari Handwritten Character Dataset](https://doi.org/10.24432/C5XS53) by Acharya and Gyawali. It fits a velocity predictor to 78,200 characters with 13,800 held out. It measures aspect, horizontal offset between ink bands, density, bow, vertical centroid and top-to-bottom ink balance. Each class uses its own training statistics. The network has 816 signed 8-bit coefficients and two scales. The browser integrates 16 steps and combines a page sample with small word variations.

On the first run, the mean absolute difference between the generated and held-out 6 × 6 feature correlation matrices was 0.0102, compared with 0.1539 for independent Gaussian samples. This measures feature correlations before the renderer limits extremes. It does not measure Hindi reading accuracy, human preference or writer identification.

[atlas.py](atlas.py) uses HarfBuzz to shape the glyph runs from Kalam Regular, then FreeType and skeletonization to approximate the pen paths. The encoded file includes 590 traced glyphs and placement data. The style weights occupy 2,651 bytes as JavaScript. At 207,977 bytes including base64, the stroke data accounts for most of the download. Neither training data nor the source font is required at runtime.

The optional matcher compares a normalized drawing of क against 96 seeds in each of three styles. It selects a nearby shape. A single sample cannot reproduce a person's full handwriting. Heavy pen settings may close small loops. Stroke order is approximate and should not be used as a handwriting curriculum.

## Rebuild

Use Python 3.12 in a fresh virtual environment from this folder. Run Node.js 22.12 or later for tests. The following commands write to a separate build directory so you can compare files before replacing the published assets.

```sh
python -m pip install -r requirements.txt
mkdir -p build
curl -fL 'https://archive.ics.uci.edu/static/public/389/devanagari+handwritten+character+dataset.zip' -o build/data.zip
curl -fL 'https://raw.githubusercontent.com/google/fonts/main/ofl/kalam/Kalam-Regular.ttf' -o build/Kalam-Regular.ttf
OPENBLAS_NUM_THREADS=1 python train.py build/data.zip build/style-model.js
python atlas.py build/Kalam-Regular.ttf build/akshar.txt
python prepare.py build/data.zip build
OPENBLAS_NUM_THREADS=1 python fit.py build
OPENBLAS_NUM_THREADS=1 python vectorize.py build build/glyphs.txt
node ../test.mjs
```

Tests exercise the shipped assets in ../dist. To test rebuilt data, replace the three generated JS and TXT assets in a working copy and run the tests again. Numeric libraries and font versions can affect the results. The inputs used for the first build have these SHA-256 digests.

- data.zip — 752e6a2e6b0d1b475375e6a9db937918bbbf7c6b7d137dbe234264029fd3b88d
- Kalam-Regular.ttf — 57cecb63d4608019371954274ae1d8c397764debd5b19d4a33c1efa4dc923c0b

Keep the [credits](../dist/akshar-credits.txt) with redistributed assets. The derived stroke atlas follows the SIL Open Font License 1.1. The UCI source data is CC BY 4.0.
