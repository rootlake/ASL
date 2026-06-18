# ASL Fingerspell Practice

A mobile-friendly web app for learning ASL fingerspelling with your phone's front camera. Match hand shapes, get quizzed on letters, and spell short words ù all in the browser, with no install and no data leaving your device.

## Live demo

GitHub Pages URL (after you enable Pages on `main` / root):

**https://rootlake.github.io/ASL/**

Generate a QR code from that URL to open on your phone.

## Run locally

```bash
cd signLanguage
python3 -m http.server 8780
```

Open `http://localhost:8780` in Chrome or Safari and allow camera access. Localhost counts as a secure context, so the camera works without HTTPS.

## How to use

1. Tap **Start practice** and allow camera access.
2. **Learn** ù match each letter shape; hold ~70% match to advance.
3. **Quiz** ù show the prompted letter; build a streak.
4. **Words** ù spell BOY, CAB, LAY, COY one letter at a time.

Hold your phone in portrait, arm's length, palm toward the camera. Good lighting helps tracking.

## Starter letters

A ù B ù C ù I ù L ù O ù V ù Y

Rule-based matching compares MediaPipe hand landmarks to expected finger positions. Hints coach you when you're close ù perfect for practice, not certification.

## Tech

- Vanilla JS (ES modules, no build step)
- [MediaPipe Hand Landmarker](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker/web_js)
- GitHub Pages for static hosting (HTTPS required for camera on non-localhost)

## Deploy to GitHub Pages

```bash
git init
git add .
git commit -m "Add ASL fingerspell practice web app"
git branch -M main
git remote add origin https://github.com/rootlake/ASL.git
git push -u origin main
```

Then in the repo: **Settings ? Pages ? Deploy from branch `main` / root**.

## Browser support

- Chrome (Android/desktop) ù best experience
- Safari (iPhone) ù supported; may use CPU fallback for MediaPipe
- Requires HTTPS in production (GitHub Pages provides this)

## Project structure

```
signLanguage/
??? index.html
??? app.js              # Learn / Quiz / Words modes
??? hands.js            # MediaPipe + front camera
??? asl-templates.js    # Letter pose definitions
??? letter-scorer.js    # Rule-based matching + hints
??? styles.css
??? assets/letters/     # Reference SVG diagrams
```

## License

MIT
