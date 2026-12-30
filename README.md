# Pawpoint

A Mac menu-bar app: add 1–3 photos of your cat and get an animated 3D cat, with its markings, that follows your pointer. Or start from a ready-made cat.

- **To add photos:** choose "Make a cat from photos, or edit one…" from the cat icon in the menu bar, or open the app again while it is running.
- **To send it to testers:** `./share.sh` makes `dist/Pawpoint-app.zip` (the app and a note on opening it) and `dist/Pawpoint-demo-page.zip`. With a "Developer ID Application" certificate on the Mac it signs the app, and with a saved login named `pawpoint` (`xcrun notarytool store-credentials pawpoint`) it also uploads the app to Apple to be checked, so it opens elsewhere without being blocked. Without them every tester has to click "Open Anyway" once. `./share.sh local` skips both.
- **Guide:** the demo page doubles as the app's guide. It opens on the first start and later from "Guide" (使用指南) in the menu.
- **Languages:** Chinese and English. It follows the Mac's (or browser's) own language, and uses English when that is neither. A choice made at the top of a window or in the menu is kept. The pages' words are in `web/lang.js`, the menu's in `Sources/Words.swift`; the English text is the key, so a changed English line needs its Chinese line changed too.
- **To build the app:** `./build.sh`, then open `dist/Pawpoint.app`. Needs macOS 14+ and Xcode. No downloads or outside libraries.
- **Keeps its distance:** the cat waits a little way from the pointer (Close, Normal or Far in the menu). Gentle movement nearby tempts it into a game: it creeps up, lifts a paw, swipes at the pointer, holds on if it catches it, then backs away. How often, how roughly and how long depends on its personality.
- **Typing:** it sits at a small keyboard and presses a key when you do. The app sees only how many keys were pressed, never which.
- **Touch:** the pointer is your hand. Bring it right up to the cat and it usually stays, though now and then it backs off, depending on its personality. Stroke its head and it closes its eyes, leans into you, purrs and gives hearts. Scratch its chin and it lifts its head and purrs loudest. Stroke its back and its other end goes up. Rub its belly and it may roll over for more, trap your hand and kick, or swat you. Keep going and it moves from one pose to another every few seconds: nuzzling, leaning, reaching up, treading, lying flat, or on its back in one of six ways. Touch a paw and it draws the paw back. Cats with less patience warn you first, with flat ears and a lashing tail. Its tail keeps out of reach, and teasing it for too long gets an answer. You can stroke a sleeping cat without waking it. Clicks still go to whatever is underneath.
- **Sounds:** a purr that swells and fades with your hand, plus meows, hisses and paw taps, all made in code. Choose Off, Purring only (the default) or All sounds under Sounds in the menu.
- **Personality:** Easy-going, Lazy, Shy, Playful, Clingy, Grumpy or Hunter, saved with each cat. It decides how often the cat follows, how fast and how far, how close it stays, how it answers clicks, scrolling, typing and stroking, how it carries itself and what it does when left alone. Set it in the maker window or under Personality in the menu.
- **Build:** body roundness, leg length, face, ears and tail are read from the photos, and every one can be changed by hand. The range runs from slim to very bulky; past "round", the cheeks, head, neck and legs fill out with the body, the legs stand wider and the cat waddles. Leg thickness and head size cannot be read from a photo, so they are sliders only. All of it is ratios within one cat, because a photo has no scale: real size and weight cannot be read, so Size is a choice. Every cat keeps nearly the same head, legs and height, so they look like one family: the photo mostly decides how slim or fat the body is, other parts change only slightly, and Size varies by about 15% either way. It works best with the whole cat from the side, standing or sitting with its feet in view; sitting face-on works too. A lying or cropped cat gives only a guess from the head, and the maker window says so. It leans towards "average" when unsure.
- **Energy:** build and size set how active the cat is within its personality. A light cat plays more, rests less, runs faster and springs higher; a heavy one lands harder, tires sooner and naps more. The Energy slider overrides it.
- **Sleep:** left alone it lies down and sleeps for minutes, how long depends on its personality, whatever the pointer does. After that it wakes when you are about. Click it to wake it at once, or press and drag it somewhere else: it stays limp and asleep, held by the scruff or the hips. While it sleeps, a small clear window over its body takes the clicks meant for it; everywhere else clicks pass through as usual.
- **What it reacts to:** pointer movement, clicks, dragging, scrolling, stroking and typing. For typing, macOS gives the app only a count of key presses, never which keys. No special permissions are needed.
- **How it follows:** it notices the pointer has moved, gets up, turns and runs over at its own speed, then slows to a stop. Small pointer movements only turn its head, and clicks, scrolling or shaking never cut a run short. Pick Relaxed, Natural or Quick under Chasing speed in the menu.
- **Calm changes:** every action flows out of the one before it, reactions quickly and everything else unhurried. It starts nothing new while you are busy moving the pointer, and sits for a while between performances.
- **Light on the battery:** it draws at the screen's full rate only while something moves quickly, and 8 times a second when the cat is nearly still. Hidden, it draws nothing. In the Mac's Low Power Mode it never goes above 60 drawings a second.
- **Photos:** analysed on the Mac by Apple's Vision framework. They are not uploaded or saved; only the finished cat is kept, in `~/Library/Application Support/Pawpoint`.

| File | What it does |
|---|---|
| `Sources/Analyse.swift` | Finds the cat, its joints and its outline in a photo |
| `Sources/App.swift` | Menu bar, desktop window, saved cats |
| `web/model.js` | The cat's body and skeleton |
| `web/render.js` | Fur, eyes, whiskers, shadow |
| `web/motion.js` | The movement engine and its actions |
| `web/sound.js` | The cat's voice and purr, made without recordings |
| `web/persona.js` | The personalities, and how build and size change them |
| `web/coat.js` | Moves the photo's colours onto the cat |
| `web/build.js` | Reads the cat's build from its photos |
| `web/brain.js` | Decides what the cat does |
| `web/presets.js` | Eight ready-made cats |
| `web/studio.*` | The photo and adjustment screen |
| `site/`, `site.sh` | The demo page. `./site.sh` gathers it into `dist/site`, which opens straight from the file or can be hosted anywhere |

The cat design, movements and code were written for this project. No art, animation or code from Cat Cursor, Purrsor or Meow Cursor is included.

Drawing at 120 Hz uses a WebKit setting that Apple does not document (`drawAtFullRefreshRate` in `Sources/Web.swift`). Without it the cat runs at 60, and an App Store version could not use it.

Known limits: cats only; Mac only; one unseen side is mirrored; a body not shown in any photo is guessed; long fur reads as a rounder body; a round cat sitting face-on or lying down is often read as average, so check the "Slim to bulky" slider; not signed for sharing with other people.

## Icon

`icon/draw.js` draws the app icon from the British grey, and `icon/make.sh` packs it into `icon/Pawpoint.icns`, which `build.sh` puts in the app. Run `make.sh` only when the icon changes. It leaves out sizes below 64 pixels because macOS puts a grey tile round them.
