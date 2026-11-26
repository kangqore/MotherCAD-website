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
| `src/app/[locale]/` | Pages: home, download, pricing, news list and posts |
| `src/components/` | Navbar, hero, sections, footer |
| `src/components/story/` | Cinematic 3D scroll chapters |
| `src/components/three/` | Shared 3D kit and the laser machine model |
| `messages/en.json`, `messages/hi.json` | All site copy |
| `content/news/` | News posts (MDX) |
| `public/brand/` | Logos and favicon sources |

## Site facts in one place

`src/lib/brand.ts` holds the contact email, installer links and social profiles.

- **Installer links** are empty while MotherCAD is in early access, so download buttons ask for access by email. Fill in `downloads.windows` / `downloads.mac` and every button switches to a real download.
- **Social icons** only appear for profiles that are filled in.

## Before launch

- Confirm `hello@mothercad.com` is a working inbox (contact, sales and early-access links all use it).
- Prices on the pricing page (₹, one-time).
- Privacy policy, terms and refund policy pages (needed before taking payments).

## Keep the site truthful

Every feature the site names must exist in the software (`kangqore/MotherCAD`). When the software gains or changes a feature, update the story copy in `messages/en.json` and `messages/hi.json`, and the interface mock-up in `src/components/story/Interface.tsx`.
