<p align="right"><strong>🌐 Language / 语言：</strong> <strong>English</strong> | <a href="README_zh.md">简体中文</a></p>

<div align="center">
  <img src="./assets/banner.png" alt="Pawpoint — Your own 3D cat, chasing your Mac cursor" width="100%"/>

  <br/><br/>

  <p>
    <img src="https://img.shields.io/badge/macOS-14%2B-2e2138?style=flat-square&logo=apple&logoColor=white" alt="macOS 14+"/>
    <img src="https://img.shields.io/badge/Swift-5%20%2B%20Vision-f2a0ae?style=flat-square&logo=swift&logoColor=2e2138" alt="Swift 5 + Vision"/>
    <img src="https://img.shields.io/badge/WebGL%202-Zero%20Deps-ffd6de?style=flat-square" alt="WebGL 2 Zero Dependencies"/>
    <img src="https://img.shields.io/badge/Privacy-100%25%20On--Device-a7e3c5?style=flat-square" alt="100% On-Device"/>
    <img src="https://img.shields.io/badge/EN%20%7C%20中文-Bilingual-e6d9ff?style=flat-square" alt="Bilingual EN/ZH"/>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-a7e3c5?style=flat-square" alt="MIT License"/></a>
  </p>

  <p>
    Drop in 1–3 photos and get a tiny 3D lookalike cat — with its markings, build, and attitude — living right in your Mac menu bar.<br/>
    No external libraries. No permissions. No cloud. Just a very opinionated cat.
  </p>

  <p>
    <a href="#live-demo">Demo</a> ·
    <a href="#in-action">In Action</a> ·
    <a href="#what-it-does">Features</a> ·
    <a href="#seven-personalities">Personalities</a> ·
    <a href="#quick-start">Quick Start</a> ·
    <a href="#project-map">Code Map</a>
  </p>

  <br/>

  <p>
    <a href="https://tooboss.com/pawpoint/app/">
      <img src="https://img.shields.io/badge/PLAYABLE_DEMO-TRY_IN_BROWSER-ff6f86?style=for-the-badge&logo=safari&logoColor=white" alt="Interactive Web Demo"/>
    </a>
    &nbsp;
    <a href="https://github.com/starrdye/pawpoint/releases/latest">
      <img src="https://img.shields.io/badge/DOWNLOAD_v0.1-MACOS_14%2B-2e2138?style=for-the-badge&logo=apple&logoColor=white" alt="Download Pawpoint v0.1 for macOS"/>
    </a>
  </p>
</div>

---

## 🎀 What is Pawpoint?

Most desktop pets give everyone the same pixel cat. **Pawpoint** builds *your* cat:

- 📸 **Photo → 3D cat** — Apple’s on-device Vision framework detects your cat, reads its pose and build, and wraps its real coat markings onto a soft, layered-fur 3D model. Or start instantly from **8 ready-made cats**.
- 🪶 **Zero bloat** — Native macOS menu-bar app, **no external libraries or downloads**, ~1.2 MB zipped, universal `arm64` + `x86_64`.
- 🔒 **Zero permissions, stays offline** — No Accessibility prompt, no cloud uploads, no saved photos, no account.

---

## 🐱 In Action

<div align="center">
  <table>
    <tr>
      <td align="center" width="33%">
        <img src="./assets/demo-chase.gif" alt="Playful silver tabby chasing and swatting the cursor" width="100%"/>
        <br/><b>Chase &amp; Swat</b><br/><sub>Creeps up, paws at your pointer, holds on</sub>
      </td>
      <td align="center" width="33%">
        <img src="./assets/demo-pet.gif" alt="British grey cat rolling over and purring with floating hearts" width="100%"/>
        <br/><b>Stroke &amp; Purr</b><br/><sub>Closes its eyes, flops over, floats hearts</sub>
      </td>
      <td align="center" width="33%">
        <img src="./assets/demo-type.gif" alt="Tuxedo cat typing along on a miniature keyboard" width="100%"/>
        <br/><b>Type Along</b><br/><sub>Taps its tiny keyboard when you type</sub>
      </td>
    </tr>
  </table>
  <sub><i>All previews rendered directly from Pawpoint’s own WebGL 2 fur &amp; motion engine.</i></sub>
</div>

<details>
<summary><b>See personality chase &amp; typing frame comparison</b></summary>
<br/>
<div align="center">
  <img src="./assets/actions.png" alt="Easy-going, Playful, Hunter, and Shy cat frames plus typing" width="100%"/>
</div>
</details>

### Real Photo → 3D Model

<div align="center">
  <img src="./assets/photo-to-3d.png" alt="CC0 real fat cat photo converted to a 3D Pawpoint model (front, side, back)" width="100%"/>
  <p><sub>Actual output from a single <b>CC0</b> photo (<code>File:Fat Cat.JPG</code> by Tdwittt on Wikimedia Commons) — Vision automatically inferred <b>chub 1.80</b> (max chonk), ginger-and-white coat, and waddly rear silhouette.</sub></p>
</div>

---

## 🌐 Live Demo

Pawpoint includes a **standalone interactive web demo** ([`site/index.html`](./site/index.html)) that runs the exact same WebGL 2 cat engine in your browser — pick a cat, stroke it, scroll, type, and test all 7 personalities:

**👉 [Try it live at tooboss.com/pawpoint/app/](https://tooboss.com/pawpoint/app/)**

```bash
# Or bundle and open locally in one command
./site.sh && open dist/site/index.html
```

> Inside the Mac app, the same page doubles as the interactive **Guide (使用指南)**.

---

## ✨ What It Does

### 🖱️ Pointer Play & Following
- Keeps a cozy distance (*Close*, *Normal*, or *Far* in the menu) and turns its head for small pointer movements.
- Gentle motion nearby tempts it into a game: it creeps up, lifts a paw, swipes at your cursor, holds on if it catches it, and backs away.
- Choose **Relaxed**, **Natural**, or **Quick** chasing speed. Clicks, scrolling, and shaking never cut a run short.

### 🤍 Petting & Touch Reactions
Your pointer doubles as your hand — and **clicks still pass straight through** to whatever is underneath:
- **Head** — closes its eyes, leans in, purrs, and floats little hearts.
- **Chin** — tilts its head up and purrs loudest.
- **Back** — up goes the other end.
- **Belly** — might roll over for more, *trap your hand and bunny-kick*, or swat you.
- **Paws & Tail** — pulls paws back when touched; teasing its tail earns a flat-eared warning and eventual answer.
- Keeps switching poses every few seconds (nuzzling, reaching up, treading, lying flat, or rolling on its back in six ways). You can even stroke a sleeping cat without waking it.

### ⌨️ Typing Companion
Sits at its own miniature keyboard and taps a key whenever you type. macOS only gives Pawpoint the *count* of key presses — **never which keys**.

### 🔊 Synthesized Purrs & Meows
No audio recordings bundled. A purr that swells and fades with your hand, plus meows, hisses, and paw taps — all generated in code. Toggle **Off**, **Purring only** *(default)*, or **All sounds** from the menu bar.

### 😴 Real Naps
Left alone, it curls up and sleeps for minutes (longer for lazy cats). Click to wake it right away, or **press and drag** it somewhere else — it stays limp and asleep, carried by the scruff or hips. While asleep, only a tiny invisible click-catcher over its body responds; everywhere else passes right through.

### 🎨 Photo Maker & Build Sliders
Reads **body roundness, leg length, face width, ears, and tail** from 1–3 photos, with every trait tweakable by hand (plus a coat brush & colour picker to touch up unseen angles).
- Past *round*, cheeks, neck, and legs fill out too — legs stand wider and the cat waddles.
- Works best with **one clear face photo** + **one full side photo (feet & tail visible)**. Cropped or lying cats fall back to a head-based guess and lean toward *average* when unsure.
- Build and size automatically shape **Energy** (light cats sprint and spring higher; heavy cats tire sooner and nap more), or override it with the Energy slider.

---

## 🐈 Seven Personalities

Saved per cat — controls following, distance, reactions, touch patience, and idle habits:

| Personality | Vibe |
|---|---|
| **Easy-going** | Comes over when you move away, then gets on with being a cat. |
| **Lazy** | Walks halfway, lies down, loves long naps, hard to wake. |
| **Shy** | Watches from afar, bolts if rushed, warms up slowly. |
| **Playful** | Races around, bats at the cursor, joins in with everything. |
| **Clingy** | Never leaves your side, purrs quickly, complains when ignored. |
| **Grumpy** | Walks over only when it feels like it; petting is at your own risk. |
| **Hunter** | Low, slow stalk, butt wiggle, pounce, and hold on. |

**8 ready-made presets included:** Ginger tabby · Silver tabby · Black · White · Tuxedo · Calico · Siamese · British grey.

---

## 🚀 Quick Start

**Download (signed & Apple notarized):** Grab **`Pawpoint-app.zip`** from [**GitHub Releases (v0.1)**](https://github.com/starrdye/pawpoint/releases/latest) — unzip, drag `Pawpoint.app` into `/Applications`, and open normally.

**Or build from source:** macOS 14+ (Sonoma or later) and Xcode Command Line Tools. No downloads or third-party packages.

```bash
# Build dist/Pawpoint.app (universal arm64 + x86_64)
./build.sh
open dist/Pawpoint.app

# Bundle the standalone interactive demo / guide page
./site.sh
open dist/site/index.html
```

- **Add your own cat:** Click the cat icon in the menu bar → *"Make a cat from photos, or edit one…"* (or open Pawpoint again while it’s running).
- **In-app guide:** The interactive demo page opens on first launch and anytime from **Guide (使用指南)** in the menu bar.
- **Languages:** Follows your Mac’s language (**English** or **中文**, defaulting to English otherwise), switchable live in the window or menu bar.

### Sharing with Testers

```bash
# Local unsigned tester zips (dist/Pawpoint-app.zip + dist/Pawpoint-demo-page.zip)
./share.sh local

# Signed & Apple-notarized zips (requires Developer ID cert + keychain profile "pawpoint")
xcrun notarytool store-credentials pawpoint
./share.sh
```

Without a Developer ID certificate and notarization, macOS Gatekeeper asks testers to click *"Open Anyway"* once on first launch (`site/how-to-open.txt` is automatically included in the zip).

---

## 🔒 Privacy & Battery

- **On-device photos:** Analysed locally with Apple’s Vision framework. Original photos are never uploaded or saved — only the finished cat JSON is stored in `~/Library/Application Support/Pawpoint`.
- **No keylogging:** Uses `CGEventSource.counterForEventType` for total press count only; never sees which keys you press.
- **No special permissions:** Mouse, scroll, and click reactions work out of the box without Accessibility or Input Monitoring prompts.
- **Battery friendly:** Draws at full refresh rate only during fast motion, drops to **8 fps** when nearly still, stops drawing completely when hidden, and caps at **60 fps** in Low Power Mode.

---

## 🗺️ Project Map

| Path | What it does |
|---|---|
| `Sources/Analyse.swift` | On-device Vision cat detection, body pose, and foreground mask |
| `Sources/App.swift` | Menu bar, transparent desktop window, nap click-catcher, saved cats |
| `Sources/Web.swift` | WebKit bridge & full-refresh-rate setup |
| `Sources/Words.swift` | Menu bar strings (`en` / `zh` — English is the key) |
| `web/model.js` | Procedural 3D cat body and skeleton |
| `web/render.js` | WebGL 2 layered fur-shell shader, eyes, whiskers, and shadow |
| `web/motion.js` | Skeletal movement engine and desktop poses |
| `web/sound.js` | Procedural WebAudio purr, meow, hiss, and paw taps |
| `web/persona.js` | Seven personalities and build/size energy modifiers |
| `web/coat.js` · `web/build.js` | Photo colour mapping & body-proportion inference |
| `web/brain.js` | Autonomous behavior, play, sleep, and stroking logic |
| `web/presets.js` | Eight ready-made cats |
| `web/studio.*` · `web/lang.js` | Photo maker UI, coat painter, and bilingual string table |
| `site/` · `site.sh` | Playable web demo & in-app guide (bundled into `dist/site`) |
| `icon/draw.js` · `icon/make.sh` | Generates `icon/Pawpoint.icns` from the British grey (omits sizes < 64 px to avoid macOS’s grey tile) |

<details>
<summary><b>Known limits & technical notes</b></summary>

- **Scope:** Cats only; macOS 14+ only (no Windows version).
- **Photo guesses:** One unseen side is mirrored; bodies missing from every photo are guessed; long fur reads slightly rounder; round cats sitting face-on or lying down often read as *average* (adjust with the *Slim to bulky* slider).
- **120 Hz note:** Full refresh-rate drawing uses an undocumented WebKit preference (`drawAtFullRefreshRate` in `Sources/Web.swift`). Without it the cat runs at 60 Hz — a Mac App Store build would need to omit it.
- **Distribution:** Prebuilt releases (`Pawpoint-app.zip`) are signed with Developer ID and Apple notarized (`source=Notarized Developer ID`). Unsigned local builds trigger Gatekeeper once until signed with `./share.sh`.
- **Original work:** The cat design, movements, and code were written for this project — no art, animation, or code from Cat Cursor, Purrsor, or Meow Cursor is included.

</details>

<div align="center">
  <br/>
  <img src="./icon/icon.png" alt="Pawpoint icon" width="76"/>
  <br/>
  <sub>Made with Swift, Vision, WebGL 2, and a little bit of cat attitude 🐾</sub>
</div>
