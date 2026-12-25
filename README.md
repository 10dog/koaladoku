# Koaladoku

Plain HTML/CSS/JS, no dependencies. Double-click `index.html`, or run `npm start` and open http://localhost:5173.
To play on a phone on the same Wi-Fi: `node serve.js --lan`, then open `http://<your PC's IP>:5173`.

`npm run verify` checks the 30 levels and a year of dailies.

| File | What it does |
|---|---|
| `js/engine.js` | Seeded generator, uniqueness solver, logic solver (hints, mistake reasons) |
| `js/board.js` | Board drawing, tap/drag/double-tap, keyboard |
| `js/main.js` | Rules, saves, screens, dialogs |
| `js/sprites.js` | All pixel art |
| `js/font.js` | Pixel font, built in memory |
| `js/audio.js` | Sound effects |
| `tools/pick-seeds.js` | Re-picks campaign seeds for the difficulty ramp |

When publishing a change, bump the `?v=` numbers in `index.html` so phones skip their cached copy.

Keyboard: arrows move, Space/X marks, Enter places, Z undoes.
