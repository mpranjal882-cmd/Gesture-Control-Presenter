# AirSlide — 2-minute demo script

For presenting AirSlide to judges. The three messages to land:
1. **The AI runs fully in the browser.**
2. **It works offline.**
3. **No data leaves the laptop.**

---

## Before you go on stage (5 minutes earlier)

- [ ] Laptop **plugged in** (battery saver slows tracking). Close Zoom, Teams and other heavy apps.
- [ ] Open the deployed site (or `npm run preview`) **while online**. Click **Use Demo Slides** once so the camera permission is granted, then close the presentation. The app is now cached.
- [ ] **Turn Wi-Fi off.** Reload the page to prove to yourself it still loads.
- [ ] Have your own PDF ready on the desktop. Optionally, use the demo slides as your deck.
- [ ] Face a light. A bright window should not be behind you. Sit about an arm's length from the webcam.
- [ ] Settings already chosen (gear icon). The tutorial is already completed, so it won't pop up during the demo.
- [ ] Browser zoom at 100%, other tabs closed, notifications muted.

---

## The script (≈ 2:00)

| Time | Do | Say |
|---|---|---|
| **0:00 – 0:15** | Landing page on screen. Point at the Wi-Fi icon showing **off**. | "Presenters are stuck behind a laptop or a clicker. This is **AirSlide**: you present with your hands. And notice: my Wi-Fi is **off**." |
| **0:15 – 0:35** | Drag your PDF onto the drop zone (or click **Use Demo Slides**). Point at the camera preview with the skeleton. | "I just opened a normal PDF. That skeleton is an AI model tracking 21 points on my hand, about 30 times a second. It runs **inside the browser**, on this laptop's GPU, through WebAssembly. There's no server, and nothing is uploaded." |
| **0:35 – 0:50** | **Swipe right** twice, then **swipe left** once. | "Swipe right: next slide. Swipe left: back. One swipe is one slide, and the 'Next' confirmation shows it understood me." |
| **0:50 – 1:05** | **Point** with your index finger and move the laser over a key point. | "Point, and I get a laser pointer. No extra hardware." |
| **1:05 – 1:20** | **Pinch** and circle something. Then hold an **open palm** until the ring fills. | "Pinch to draw: I can circle what matters. Open palm, hold, and it's clean again." |
| **1:20 – 1:35** | **Pinch with both hands** and pull them apart to zoom into a detail. Open palm to reset. | "Two hands to zoom into a chart, like a touchscreen, but in the air." |
| **1:35 – 1:45** | Make a **fist**, hold until "Paused". Talk while moving your hands; nothing changes. Fist again to resume. | "When I just want to talk with my hands, a fist pauses it. Another fist, and it's back." |
| **1:45 – 2:00** | Back to the first slide. Optionally press `F` for fullscreen. | "So: the AI runs entirely in the browser, it works offline (Wi-Fi has been off the whole time), and **no video or slides ever leave this laptop**. It's just a website: open the link, allow the camera, present. Thank you!" |

---

## If something goes wrong

- **Gestures not responding:**
  - Check the camera preview (press `H`) and step into the light.
  - AirSlide also shows tips automatically after 10 s.
  - Keep going with the **arrow keys**: every gesture has a keyboard key. Say: "And there's always a keyboard fallback."
- **Wrong camera (black preview):** press `K` to switch to the next camera.
- **Slide changed by accident:** swipe left, or press `←`.
- **It feels slow:** AirSlide lowers the camera resolution by itself after 3 s and shows a notice. Plug in the charger.

## Likely judge questions — short answers

- **"Which AI model?"** Google's MediaPipe Hand Landmarker (about 7.5 MB). It finds 21 3D points per hand. On top of it, we wrote our own gesture engine: finger-extension maths normalised by hand size, smoothing, swipe speed checks and hold timers.
- **"How do you avoid false triggers?"**
  - A pose must hold for 3 frames.
  - Swipes need speed *and* distance within 300 ms.
  - The hand moving back after a swipe is ignored.
  - Swipes are disabled while pointing or drawing.
  - Destructive actions (clear, pause) need a 1-second hold, shown by the ring.
- **"How does it work offline?"** Everything (model, WebAssembly runtime, PDF engine, fonts) is bundled with the app. A service worker stores a copy on first visit. Nothing loads from a CDN, and you can check the Network tab.
- **"Is it private?"** Video frames are analysed in memory and discarded. There's no backend at all, so there is nowhere for data to go.
- **"Performance?"** It runs at about 30 FPS on a normal laptop. If FPS drops below 20 for 3 seconds, it lowers the camera resolution automatically.
- **"What if two people are in the frame?"** It follows the biggest, closest hand for single-hand gestures.
- **"What's next?"** Presenter notes on a second screen, PowerPoint/Google Slides import, and custom gestures.
