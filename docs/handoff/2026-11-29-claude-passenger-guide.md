# Route 83 Passenger Guide (Claude, 2026-11-29)

First-time onboarding, desktop only, not committed. Code: `js/onboarding/` (storage, steps + state machine, events, overlay, controller), `css/onboarding.css`, copy in `js/content.js` (`ui.onboarding`, `ui.controlHowTo`).

- Choice lives on the intro ticket (`.intro-guide-choice`); the guide starts only after "Start the Journey" (`createIntro` `onClose`), never after the CV shortcut.
- Steps complete on real app events (scroll, Journey open, stop click, ride start, hide then restore); Next/Back always work.
- Tips: one at a time, once each, 15 s apart; the watcher stays only while a tip is unseen.
- Options → "How to use this site" restarts it. Params: `?onboarding=force|reset|skip`. Storage key `samuel-portfolio-onboarding` (v1).
- `autoride` keeps running when the card is clicked (`keep` in `main.js` includes `.ob`).
- Not covered: mobile (paused), reduced motion (the site opens in summary mode there, so no guide), Lighthouse.
- Any reload (any host) acts as `?onboarding=force`: the boarding choice shows again (owner's request, 2026-11-29); a saved `running` step is not resumed after a reload.
- Critique round (2026-11-29): the guide is now 5 steps (the options step moved into the Passenger Pass). Step 5 rings the real hide pill and shrinks to a top line while the interface is hidden. The Pass carries a Download CV link.
- Weather tip: shown once, on the first rain in any city (main.js calls onboarding.notify('rain') while it rains) or on arrival in Glasgow. Tested in real Chrome with browser-harness (rain and clear+Glasgow, EN and PT).
- Update (2026-12-15): the summary mode is gone, so visitors with reduced motion get the intro, the boarding choice and the guide like everyone else. The ride options moved from the stub to the body of the ticket.
