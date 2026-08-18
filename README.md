# indo-sign — BISINDO Trans live demo

A small web demo around the [`bisindo-trans`](https://pypi.org/project/bisindo-trans/)
package: **open your camera, do a hand sign, and see Indonesian + English text.**

## ⚠️ Important: what `bisindo-trans` actually is

`bisindo-trans` is **text-to-text only**. It takes already-recognized sign
*glosses* (e.g. `SAYA MAKAN NASI`) and turns them into fluent Indonesian
(`Saya makan nasi.`) using an N-gram + rule-based pipeline (optional GPT-2
neural mode). **It does not look at a camera, image, or video** — there is no
sign-recognition model inside it.

So this demo adds the missing pieces around it:

```
 Browser camera ──► MediaPipe Hands ──► gesture→gloss ──►  bisindo-trans  ──►  english.py
 (getUserMedia)      (hand landmarks)    (rule-based)      (real package)      (dictionary)
      REAL                REAL              DEMO              REAL                 DEMO
                                       Indonesian text ◄─────┘         English text ◄──┘
```

- **Camera + hand tracking are real and live** — Google MediaPipe Hands runs
  in your browser and gives 21 hand landmarks per frame.
- **Gesture → gloss is a simplified rule-based demo.** It reads which fingers
  are extended and maps a handful of handshapes to glosses. Real BISINDO
  recognition needs a trained vision model, which is out of scope here — so
  there's also a tap-to-build word palette that always works.
- **Gloss → Indonesian is the actual `bisindo-trans` package** (vendored in
  `./bisindotrans`).
- **Indonesian → English is a small offline dictionary** (`server/english.py`),
  so no API keys / network needed.

## Run it

```bash
./run.sh
# then open the printed URL (needs https or localhost for camera access)
```

Or manually:

```bash
python3 -m pip install --user --break-system-packages -r requirements.txt
python3 server/app.py       # PORT env var optional, default 3000
```

Open the page, click **Start camera**, hold a handshape steady for ~1s to add
its gloss (see the on-screen cheat-sheet), or tap words in the palette, then
hit **Translate →**.

## Files

| path | what |
|------|------|
| `bisindotrans/` | vendored copy of the real `bisindo-trans` package |
| `server/app.py` | Flask backend: `/api/translate` → gloss → Indonesian → English |
| `server/english.py` | offline Indonesian→English layer |
| `web/index.html` `web/app.js` `web/style.css` | camera + MediaPipe + UI |

## Example

| glosses (signs) | Indonesian | English |
|-----------------|-----------|---------|
| `SAYA MAKAN NASI` | Saya makan nasi. | I eat rice. |
| `TERIMA KASIH IBU` | Terima kasih ibu. | Thank you mother. |
| `SAYA MAU PERGI SEKOLAH` | Saya ingin pergi sekolah. | I want go school. |

## Credit

`bisindo-trans` by Muhammad Aldi Alfatih —
<https://github.com/AldiAlfatih/bisindo-trans> (MIT).
