# MotherCAD

Laser engraving software. This repository contains the **MotherCAD marketing website** (the software itself is developed separately).

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS v4
- next-intl — English (`/en`) and Hindi (`/hi`)
- React Three Fiber / Three.js — 3D scroll story, all models built in code
- Web Audio — procedural laser sound (no audio files)
- MDX — news posts in `content/news/`

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Project layout

| Path | What it is |
|---|---|
| `src/app/[locale]/` | Pages: home, download, pricing, news |
| `src/components/` | Navbar, hero, sections, footer |
| `src/components/story/` | Cinematic 3D scroll chapters |
| `src/components/three/` | Shared 3D kit and the laser machine model |
| `messages/en.json`, `messages/hi.json` | All site copy |
| `content/news/` | News posts (MDX) |
| `public/brand/` | Logos and favicon sources |

## Placeholders to replace before launch

- Prices on the pricing page
- Installer download links (Windows / macOS)
- Customer and partner names
- Interface mock-up in the "MotherCAD interface" chapter (should match the real UI)
