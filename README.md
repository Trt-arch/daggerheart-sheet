# Daggerheart Character Sheet

A local-first, browser-based character sheet based on the supplied one-page reference. This is an unofficial fan project and is not affiliated with Darrington Press or Critical Role.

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

The GitHub Actions workflow in `.github/workflows/deploy.yml` builds the app and deploys `dist/` when code is pushed to `main`. In repository settings, select **Settings → Pages → Build and deployment → GitHub Actions**.

Expected URL: https://trt-arch.github.io/daggerheart-sheet/

## Local data and offline use

- Character data is stored in browser `localStorage` under `daggerheart-sheet:v1`.
- Changes are saved automatically after a short delay.
- HP capacity can be set from 1 to 12 boxes; Stress has 12 boxes.
- HP and Stress boxes are dotted by default: left-click to mark, right-click to toggle a solid outline.
- Export one character or the complete character library as JSON.
- Import a previously exported character or library.
- A service worker caches the app shell after the first successful online load.
- Local data is not synchronized across devices and is not encrypted. Clearing site data can erase it; keep JSON backups.

## Current scope

This foundation reproduces the main sections and editable trackers from the supplied sheet, and includes multiple local characters, backup/restore, responsive layout, and offline app-shell caching. Automated rule calculations, dice rolling, domain-card lookup, and multiplayer are not implemented yet.

This project is unofficial. Daggerheart is the property of its respective rights holders.