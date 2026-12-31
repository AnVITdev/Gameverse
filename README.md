<div align="center">

# 🎮 GameVerse

**A multi-genre web game portal and a 360° 3D zone — play right in your browser, no install needed!**

[![Live Demo](https://img.shields.io/badge/Play%20Now-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://gameverse-gray-six.vercel.app)
[![Games](https://img.shields.io/badge/56%2B%20Games-2D%20%7C%202.5D%20%7C%203D-ff6b35?style=for-the-badge)](./apps/web)
[![Platform](https://img.shields.io/badge/PC%20%26%20Mobile-Keyboard%20%2B%20Touch-2ea44f?style=for-the-badge)](./apps/web)
[![Vite](https://img.shields.io/badge/Vite-TypeScript-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)

*More than 56 games, from action, fighting and sea adventure to classic puzzles and 360° 3D worlds. Built for desktop and landscape phones, with offline downloads you can play any time.*

</div>

---

## ✨ Highlights

- **56+ games ready to play** — just open the link. No sign-in and no big download.
- **Every genre**: Action, Fighting, Strategy, Puzzle, Sports, Rhythm, Arcade, Adventure & 360° 3D.
- **Plays on any device**: the same rules work with **keyboard / mouse** (PC) and **touch buttons / virtual joystick** (phone).
- **Real challenge**: many classic games have up to 4 difficulty levels, including the very hard **ASIA** level.
- **Offline play**: every game has a standalone HTML file in `apps/web/public/downloads/` that you can save and play without a network.

---

## 🔥 Featured games

| Game | Genre | Short description |
|---|---|---|
| **🌆 Neon City 3D 360°** | Action / Open world (3D) | A full 3D open city with a 360° camera and HDRI sky: 8 playable characters, drivable sedans, roaming animals and 4 missions (delivery, passenger pickup, chase, checkpoint race). |
| **🌆 Neon City 2.5D** | Action / Open world (2.5D) | The compact 2.5D spin-off: a 3000m city, drift driving, a 1–5 star wanted level with police chases, delivery jobs and a saved cash record. |
| **⚓ Legend of the Sea** | Sea adventure | Explore 12 islands, trade, catch 12 fish species, hunt relics, fight a two-phase Kraken and play from a first-person view at the bow. |
| **🥊 Fighting Arena** | 2D fighting | 14 characters with punches, kicks, throws, dashes, two-tier special moves, 4 arenas, and 2-player or AI matches. |
| **⚡ Warzone: Neon Battle** | Action | Fast-paced shooting in a bright neon arena. |
| **⚔️ MOBA 3v3** | Strategy / Arena | Push towers together and take down the enemy in short 3v3 matches. |
| **🛡️ Warrior H5** | Action | Sweep through enemies and keep upgrading your power. |
| **🪂 PUBG / Free Fire (Web)** | Survival | A compact web version that drops you into a match fast. |

### 🌐 360° 3D zone & trending games

- **Neon City 3D 360°** — the flagship 3D city is also listed at the top of the main library.
- **Safari 3D** — Meet 3D animals on a sunset savanna with a guided map.
- **Jurassic 3D** — Tour 6 dinosaur species with day/night cycles, weather, photos and an explore mode.
- **Racing 3D** — Wide tracks, a smooth chase camera and a quick reset-to-track button.
- **360° 3D Museum** — A gallery of dozens of 3D models you can turn and view freely.
- **Trending games**: *Suika Merge*, *Survivors*, *Idle Tycoon*.

---

## 🚀 Run locally

Requires **Node.js 18+**.

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Build the production bundle (for Vercel)
npm run build
```

After `npm run dev`, open the address shown in the terminal to try the full portal.

---

## ☁️ Deploy to Vercel

The project is already set up through [`vercel.json`](./vercel.json):

- **Build Command**: `npm run build && rm -rf apps/web/dist/studio`
- **Output Directory**: `apps/web/dist`
- **Clean URLs**: already on (`cleanUrls: true`)
- **Cache Control**: long-lived caching for `/assets/*` and `/3d/assets/*`

Just **import the repository** into Vercel and press **Deploy** — no environment variables are needed.

---

## 📁 Folder structure

```text
.
├── apps/
│   └── web/            # Main game portal (Vite + TypeScript + HTML + 3D)
│       ├── public/     # Web assets, the 360° 3D zone and offline downloads
│       └── src/        # Shared engine, hub and source code of each game
├── package.json        # dev / build / preview scripts
├── vercel.json         # Vercel deployment config
└── README.md           # Project overview
```

---

## 📄 Notes & credits

Some 3D models, sprites and 360° backgrounds come from free CC0 asset packs (Kenney, Quaternius, Poly Haven).

<div align="center">

**Have fun playing! If you like the project, leave a ⭐ on GitHub.**

</div>
