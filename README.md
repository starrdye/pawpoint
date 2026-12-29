# Lookalike (working title)

A Mac menu-bar app: add 1–3 photos of your cat and get an animated 3D cat, with its markings, that follows your pointer. Or start from a ready-made cat.

- **Build:** `./build.sh`, then open `dist/Lookalike.app`. Needs macOS 14+ and Xcode. No downloads or outside libraries.
- **Photos:** analysed on the Mac by Apple's Vision framework. They are not uploaded or saved; only the finished cat is kept, in `~/Library/Application Support/Lookalike`.

| File | What it does |
|---|---|
| `Sources/Analyse.swift` | Finds the cat, its joints and its outline in a photo |
| `Sources/App.swift` | Menu bar, desktop window, saved cats |
| `web/model.js` | The cat's body and skeleton |
| `web/render.js` | Fur, eyes, whiskers, shadow |
| `web/motion.js` | Walk, run, sit, sleep and other movements |
| `web/coat.js` | Moves the photo's colours onto the cat |
| `web/brain.js` | Decides what the cat does |
| `web/presets.js` | Eight ready-made cats |
| `web/studio.*` | The photo and adjustment screen |

The cat design, movements and code were written for this project. No art, animation or code from Cat Cursor, Purrsor or Meow Cursor is included.

Known limits: cats only; Mac only; one unseen side is mirrored; a body not shown in any photo is guessed; not signed for sharing with other people.
