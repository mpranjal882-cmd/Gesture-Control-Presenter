# AirSlide — by Solvix Lab

**Present without touching anything.** AirSlide turns your laptop webcam into a touch-free presentation remote. Open a PDF, then change slides, point, draw and zoom using only hand gestures.

The hand-tracking AI runs **entirely in your browser**. There is no server, no account and no upload: your video and your slides never leave your laptop, and after the first visit the app **works with no internet at all**.

## Screenshots

> 📸 *Screenshots coming soon.* Save them as `docs/screenshots/landing.png`, `presenting.png` and `settings.png`, then remove the comment markers below.

<!--
| Landing page | Presenting | Tutorial & settings |
| :---: | :---: | :---: |
| ![Landing page](docs/screenshots/landing.png) | ![Presenting with laser and drawing](docs/screenshots/presenting.png) | ![Tutorial and settings](docs/screenshots/settings.png) |
-->

---

## Features

- **Hand-gesture control:** swipe for next/previous, point for a laser pointer, pinch to draw, hold an open palm to clear, hold a fist to pause, and pinch with both hands to zoom.
- **Any PDF:** drag & drop or pick a file. Slides are rendered sharp on high-DPI screens, and the next/previous slides are pre-rendered so changes are instant. There are also built-in demo slides.
- **Live feedback:** an action toast ("➡️ Next"), a hold-progress ring, hand and FPS indicators, and a draggable camera preview with the hand skeleton.
- **Drawing saved per slide:** your notes stay on each slide when you go back to it. There are 4 pen colours.
- **Two-hand zoom** up to 3×, re-rendered sharp at every zoom level.
- **Interactive tutorial:** 4 steps, and each one completes only when you really do the gesture. You can skip it or replay it from Settings.
- **Settings:** swipe and pinch sensitivity, laser colour, and show/hide the skeleton. They're saved on this device.
- **Keyboard fallback for every action:** a presenter can always fall back to the keyboard.
- **Self-tuning:**
  - If tracking drops below 20 FPS for 3 s, the camera resolution is lowered automatically.
  - If no hand is seen for 10 s, lighting and position tips appear.
- **Prefers a real webcam:** virtual cameras (Phone Link, OBS…) are skipped, and you can switch cameras with one key.
- **Offline & private:**
  - Everything (the AI model, WebAssembly runtime, PDF engine and fonts) is served from the app itself. Nothing loads from a CDN.
  - A service worker keeps a copy of the whole app for offline use.

## Gestures

| Gesture | How to do it | Action |
| --- | --- | --- |
| 👉 **Swipe right** | Move your open hand quickly to the right | Next slide |
| 👈 **Swipe left** | Move your open hand quickly to the left | Previous slide |
| ☝️ **Point** | Raise only your index finger | Laser pointer follows your finger |
| 🤏 **Pinch** | Touch thumb and index finger, then move | Draw on the slide (open your fingers to stop) |
| ✋ **Open palm — hold 1 s** | Show your flat palm and keep it still | Clear drawings on this slide (when zoomed: reset zoom) |
| ✊ **Fist — hold 1 s** | Make a fist and keep it still | Pause / resume gesture control |
| 🤏🤏 **Two-hand pinch** | Pinch with both hands, move them apart / together | Zoom in / out (move both hands to pan) |

Tips:
- Sit about an arm's length (0.5–1.5 m) from the camera, facing a light.
- One swipe changes one slide.
- While paused, only the fist works, so you can talk with your hands freely.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `→` `↓` `Space` `Page Down` | Next slide |
| `←` `↑` `Page Up` | Previous slide |
| `F` | Fullscreen on / off |
| `Esc` | Close settings → leave fullscreen → close the presentation |
| `C` | Clear drawings on this slide |
| `P` | Pause / resume gesture control |
| `Z` | Reset zoom |
| `1` `2` `3` `4` | Pen colour: purple, red, green, yellow |
| `S` | Settings |
| `H` | Show / hide the camera preview |
| `K` | Switch to the next camera |
| `D` | Debug panel (raw gesture values) |

## Tech stack

| Part | Technology |
| --- | --- |
| Build tool | [Vite](https://vite.dev) 8 |
| Language | Vanilla JavaScript (ES modules), no framework |
| Styling | Plain CSS with custom properties, Inter variable font (self-hosted) |
| Hand tracking | [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) `HandLandmarker` (21 landmarks per hand, WebAssembly + WebGL GPU, CPU fallback) |
| PDF rendering | [pdf.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist`) |
| Offline | Service worker generated at build time (precaches every file) |
| Hosting | Static site on [Vercel](https://vercel.com) |

How it works:

```
Webcam ──► MediaPipe HandLandmarker ──► Gesture engine ──► Actions ──► Slides / laser / drawing / zoom / HUD
 (640×480)   (21 points per hand,        (poses, swipes,     (the same     (keyboard uses the
             ~30 FPS, in the browser)     holds, smoothing)    path as keys)  same actions)
```

## Run it locally

You need **Node.js 20.19+ or 22.12+** and Chrome or Edge on a laptop with a webcam.

```bash
git clone https://github.com/mpranjal882-cmd/Gesture-Control-Presenter.git
cd Gesture-Control-Presenter
npm install        # also copies the MediaPipe + pdf.js runtime files into /public
npm run dev        # open http://localhost:5173
```

Production build:

```bash
npm run build      # outputs to dist/ (including dist/sw.js for offline use)
npm run preview    # open http://localhost:4173
```

> The camera only works on `https://` or `localhost`. Offline mode (the service worker) is only active in the production build (`npm run preview` or the deployed site), not in `npm run dev`.

## Deploy to Vercel

1. Push the project to GitHub. This repo is already there: `mpranjal882-cmd/Gesture-Control-Presenter`.
2. Go to [vercel.com](https://vercel.com) and **Sign up / Log in with GitHub**.
3. Click **Add New… → Project**.
4. Under **Import Git Repository**, find **Gesture-Control-Presenter** and click **Import**. If it isn't listed, click **Adjust GitHub App Permissions** and give Vercel access to the repo.
5. On the configure screen, leave everything as detected:
   - **Framework Preset:** Vite
   - **Root Directory:** `./`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`
   - No environment variables are needed.

   These values also come from `vercel.json`.
6. Click **Deploy** and wait about a minute. You get a URL like `https://gesture-control-presenter.vercel.app`.
7. Open the URL, click **Use Demo Slides** and allow the camera. Vercel serves HTTPS, so the camera works.
8. From now on, every `git push` to `main` redeploys automatically, and other branches get preview URLs.

`vercel.json` adds long cache headers for the model, WebAssembly and pdf.js files, a `no-cache` header for `sw.js`, and a `Permissions-Policy` that allows only the camera.

**Using it offline:** open the deployed site once while online and wait a few seconds; the service worker downloads about 27 MB in the background. After that the site opens and tracks hands with Wi-Fi turned off.

## Project structure

```
src/
  main.js            wiring: creates every module and connects them
  core/              config, event bus, app state, actions, saved settings
  camera/            webcam start/stop, real-vs-virtual camera choice, resolution changes
  tracking/          MediaPipe hand tracker, frame loop, performance guard
  gestures/          gesture engine, hand-shape maths, smoothing, hold timer, one detector per gesture
  slides/            PDF loader, demo slides, renderer, navigator, zoom
  overlay/           camera→slide mapping, laser pointer, drawing layer
  input/             keyboard shortcuts
  ui/                start screen, presenter view, HUD, toast, hold ring, tutorial, settings, notices
  offline/           service worker template + registration
  styles/            CSS (variables, base, start screen, presenter, HUD)
public/models/       hand_landmarker.task (the AI model, ~7.5 MB)
scripts/             copies the MediaPipe WASM + pdf.js assets into /public on install
```

More docs:
- [Manual testing checklist](docs/TESTING.md)
- [2-minute demo script](docs/DEMO_SCRIPT.md)

## Privacy

- Video frames are analysed inside the browser and then thrown away. They are never recorded, stored or sent anywhere.
- PDFs are opened locally and are never uploaded.
- The only things saved are your settings and camera choice, in this browser's `localStorage`.
- No analytics, no cookies, no accounts.

## Browser support

Tested on desktop Chrome (Windows). Edge uses the same engine. Firefox and Safari are not tested yet. On phones the app opens, but a laptop webcam is recommended.

---

Built with ❤️ by **Solvix Lab**
