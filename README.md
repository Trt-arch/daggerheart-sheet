# Daggerheart Character Sheet

A local-first, browser-based Daggerheart character sheet and card inventory. Unofficial fan-made project; not affiliated with Darrington Press or Critical Role.

## Run locally

Requirements: Node.js 20.19+ and npm.

```powershell
npm install
npm run dev
```

## Build

```powershell
npm run build
npm run preview
```

## GitHub Pages

Vite is configured for this repository path: `/daggerheart-sheet/`.

GitHub Actions builds the production version from `main` and the review preview from `experimental`, then publishes both together. In repository settings, select **Settings → Pages → Build and deployment → GitHub Actions**.

- Production: https://trt-arch.github.io/daggerheart-sheet/
- Experimental preview: https://trt-arch.github.io/daggerheart-sheet/preview/

## Local data and offline use

- Character data is stored in browser `localStorage` under `daggerheart-sheet:v1`.
- Changes are saved automatically.
- Export one character or the complete character library as JSON.
- Import a previously exported character or library.
- The PWA service worker caches the app shell and card catalogue after their first successful online load.
- Local character data is browser-specific and not synchronized. Clearing site data can erase it; keep JSON backups.

## Base card catalogue

The searchable base-card catalogue is normalized from the Core JSON records in [daggersearch/daggerheart-data](https://github.com/daggersearch/daggerheart-data), whose README attributes the data to the Daggerheart System Reference Document 1.0 under the Darrington Press Community Gaming License.

Included base categories: 18 ancestries, 9 communities, 189 domain cards and 18 subclasses. Each subclass card contains Foundation, Specialization and Mastery sections.

The app stores card text and mechanical attributes only. It does not copy official card artwork, illustrations, logos, or proprietary card trade dress.

## Attribution and license

This product includes materials from the Daggerheart System Reference Document 1.0, © Critical Role, LLC. under the terms of the Darrington Press Community Gaming (DPCGL) License. More information can be found at https://www.daggerheart.com. Card text is normalized for this app; the upstream dataset states there are no previous modifications by others.

Sources:
- [Daggerheart SRD](https://www.daggerheart.com/srd/)
- [Darrington Press Community Gaming License 2.0](https://darringtonpress.com/license/)
- [daggerheart-data Core dataset](https://github.com/daggersearch/daggerheart-data/tree/main/core)

This project is unofficial and is not endorsed by Darrington Press or Critical Role. The rights to Public Game Content remain with Darrington Press / Critical Role as stated in the DPCGL.

## Current scope

Includes the interactive character sheet, multiple local characters, JSON backup/restore, offline app-shell caching, a card-based inventory, and a searchable Core base-card catalogue. Dice rolling, automated character progression, and multiplayer are not implemented yet.
