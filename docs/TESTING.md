# AirSlide — Manual testing checklist

Run through this before a demo or after a big change. Use desktop Chrome on a laptop with a webcam. Tick each box. Anything that fails gets a note next to it.

**Setup:** run `npm run build && npm run preview` and open http://localhost:4173. You can also test the deployed Vercel URL. Use good lighting, and sit about an arm's length from the camera.

## 1. Install & build
- [ ] `npm install` finishes and prints `[copy-assets] Copied 6/6 offline runtime assets`.
- [ ] `npm run dev` starts with no errors, and http://localhost:5173 opens the landing page.
- [ ] `npm run build` finishes and prints `offline: sw.js precaches … files`.
- [ ] `npm run preview` serves the build at http://localhost:4173.
- [ ] The DevTools Console has no red errors on load.

## 2. Landing page
- [ ] It shows the title "AirSlide", the tagline, the animated hand, the feature cards, the gesture cards and the footer "Built with ❤️ by Solvix Lab".
- [ ] Dropping a PDF onto the drop zone opens it.
- [ ] Clicking the drop zone opens a file picker; choosing a PDF opens it.
- [ ] Dropping a non-PDF file (e.g. a .png) shows a friendly error and nothing breaks.
- [ ] A password-protected or damaged PDF shows a friendly error.
- [ ] **Use Demo Slides** opens the 5 built-in slides.
- [ ] Resizing the window to phone width (or opening it on a phone):
  - [ ] the layout stacks;
  - [ ] there's no sideways scrolling;
  - [ ] a phone shows the "use a laptop webcam" note.

## 3. Camera & tracking
- [ ] On the first visit the browser asks for the camera. After you allow it, the preview shows your mirrored picture.
- [ ] The skeleton (coloured lines and dots) follows your hand smoothly.
- [ ] The FPS pill shows about 25–30 FPS.
- [ ] The "Hand detected" / "No hand" pill changes when you show or hide your hand.
- [ ] Block the camera (click the camera icon in the address bar, then Block, then reload). A clear message with a **Retry** button appears, and the keyboard still works.
- [ ] Open the camera in another app (Zoom/Teams/Camera), then start AirSlide. You see the "camera is busy" message; close the other app and press Retry.
- [ ] Unplug a USB webcam while presenting. You see the "camera was disconnected" message.
- [ ] With 2+ cameras: the switch button on the preview, or `K`, cycles cameras with a toast, and the choice is remembered after reload.
- [ ] With a virtual camera installed (Phone Link / OBS), AirSlide still opens the real webcam.
- [ ] `H` hides and shows the preview. The preview can be dragged with the mouse.

## 4. Gestures
- [ ] **Swipe right** → next slide, with toast "➡️ Next". One swipe moves exactly one slide.
- [ ] **Swipe left** → previous slide, with toast "⬅️ Previous".
- [ ] Bringing your hand back after a swipe does **not** trigger the opposite swipe.
- [ ] Slow hand movement and pointing do **not** change the slide.
- [ ] **Point** (index finger only) → the laser dot follows your finger smoothly. It reaches all four slide edges without your hand leaving the camera view.
- [ ] Lowering your hand → the laser fades out.
- [ ] **Pinch and move** → draws a smooth line. Opening your fingers stops drawing.
- [ ] Draw on slide 1, go to slide 2 (the slide is clean), come back (the drawing is still there).
- [ ] `1`–`4` change the pen colour for the next line, with a toast.
- [ ] **Open palm, hold 1 s** → the ring fills, the drawings fade away, and you see "🧹 Cleared". On a clean slide nothing happens and there's no toast.
- [ ] **Fist, hold 1 s** → "⏸ Paused" plus the paused badge. Swipe, point and pinch now do nothing. Fist again → "▶️ Resumed".
- [ ] **Two-hand pinch** → moving your hands apart zooms in (the zoom pill shows the zoom level, max 3×). Moving them together zooms out. Moving both hands pans the slide.
- [ ] After a zoom, the slide text is sharp (not blurry).
- [ ] Releasing one hand after zooming does not draw a stray line.
- [ ] **Palm hold while zoomed** → zoom resets ("🔍 Zoom reset"), and the drawings are kept.
- [ ] Changing slide while zoomed → the new slide starts at 1×.
- [ ] With two hands in view, single-hand gestures follow the bigger (closer) hand.

## 5. Keyboard (every action must also work without gestures)
- [ ] `→` `↓` `Space` `PageDown` go to the next slide; `←` `↑` `PageUp` go to the previous slide. Holding a key repeats.
- [ ] `F` toggles fullscreen, and the button icon changes.
- [ ] `C` clears, `P` pauses/resumes, and `Z` resets the zoom.
- [ ] `S` opens settings, and `Esc` closes them.
- [ ] `Esc` in fullscreen leaves fullscreen. `Esc` again closes the presentation and returns to the landing page.
- [ ] `D` shows the debug panel with live values.
- [ ] The ✕ button closes the presentation, and the camera light turns off.

## 6. Tutorial
- [ ] First presentation ever (or after clearing site data): the tutorial card appears once the camera is ready.
- [ ] Step 1 "Show your hand" completes only after your hand is visible ("✅ Nice!").
- [ ] Step 2 "Swipe right" completes only on a real swipe right.
- [ ] Step 3 "Point" completes only after pointing for a moment.
- [ ] Step 4 "Pinch to draw" completes only after you pinch, move and release.
- [ ] At the end you see the toast "🎉 You're ready to present!". After a reload the tutorial does **not** start again.
- [ ] **Skip tutorial** hides it immediately.
- [ ] Settings → **Replay tutorial** starts it again.

## 7. Settings
- [ ] The gear button (or `S`) opens the panel. The ✕ button, `Esc` or the gear again closes it.
- [ ] **Swipe sensitivity** "Very high" means a short swipe works; "Very low" needs a long swipe.
- [ ] **Pinch sensitivity** "Very high" starts drawing before your fingers fully touch.
- [ ] **Laser colour:** the swatch you pick is used by the laser immediately.
- [ ] **Show hand skeleton** off hides the lines and dots; the camera picture still shows.
- [ ] Arrow keys inside a slider change the slider, not the slide.
- [ ] Reload the page: all settings are kept.

## 8. Performance & edge cases
- [ ] Throttle the CPU (DevTools → Performance → CPU: 6× slowdown, or run something heavy). After a few seconds with FPS under 20, the notice "⚡ Camera quality lowered" appears, and FPS recovers. If it stays slow, "🐢 Tracking is still slow" appears once.
- [ ] Hide your hand for 10 s while presenting. The "🖐️ Can't see your hand" tips appear, and they disappear as soon as your hand is back.
- [ ] While paused (fist), the tips do **not** appear.
- [ ] Switch to another tab for a minute and come back. Tracking resumes, and the camera quality is **not** lowered by mistake.
- [ ] Present for 10+ minutes. FPS stays steady and the page doesn't get slower.
- [ ] Open a large PDF (50+ pages). Slide changes stay instant.

## 9. Offline & privacy
- [ ] DevTools → Network while presenting: every request goes to the app's own address. There's nothing to a CDN or any other site.
- [ ] DevTools → Application → Service workers: `sw.js` is activated. (This is only in `npm run preview` or the deployed site.)
- [ ] Application → Cache storage → `airslide-…` has about 218 entries.
- [ ] **Offline test:** turn Wi-Fi off (or DevTools → Network → Offline, or stop the preview server), then reload:
  - [ ] the landing page loads fully styled;
  - [ ] the demo slides open;
  - [ ] the hand model loads and the skeleton tracks.
- [ ] Open a PDF from the disk while offline; it renders.

## 10. Deployed site (Vercel)
- [ ] The Vercel URL opens over `https://`, and the camera permission prompt appears.
- [ ] Everything in sections 3–9 works on the deployed URL.
- [ ] After a new `git push`, the site updates. A normal reload shows the new version.
