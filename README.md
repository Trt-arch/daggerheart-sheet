# Daggerheart Character Sheet

A local-first, browser-based Daggerheart character sheet and card inventory. This is an unofficial fan-made project and is not affiliated with, endorsed by, or sponsored by Darrington Press or Critical Role.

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

GitHub Actions builds the production version from `main` and the review preview from `experimental`, then publishes both together.

- Production: https://trt-arch.github.io/daggerheart-sheet/
- Experimental preview: https://trt-arch.github.io/daggerheart-sheet/preview/

In repository settings, choose **Settings → Pages → Build and deployment → GitHub Actions**.

## Local data and offline use

- Character data is stored in browser `localStorage` under `daggerheart-sheet:v1`.
- Changes are saved automatically.
- Export one character or the complete character library as JSON.
- Import a previously exported character or library.
- The service worker caches the app shell and bundled card catalogue for offline use after they have been loaded successfully.
- Local character data is browser-specific and is not synchronized between devices. Clearing site data can erase it; keep JSON backups.

## Searchable card catalogue

The app bundles a normalized JSON catalogue based on the Daggerheart System Reference Document 2.0 (August 25, 2026), using the structured transcription in [JHerrin00/daggerheart-srd-2.0](https://github.com/JHerrin00/daggerheart-srd-2.0).

The current catalogue contains **919 records**:

| Category | Records |
|---|---:|
| Domain cards (including Dread) | 210 |
| Classes | 13 |
| Subclasses | 26 |
| Ancestries | 25 |
| Communities | 15 |
| Transformations | 6 |
| Weapons | 315 |
| Armor | 69 |
| Items | 120 |
| Consumables | 120 |
| **Total** | **919** |

Each subclass record groups its Foundation, Specialization, and Mastery progression features together. Domain cards can be sorted by level ascending, level descending, or alphabetically (A–Z / Z–A). All catalogue categories can be searched by name, rules text, domain, class, trait, feature, and relevant metadata.

The catalogue can be browsed without an external API. Its JSON file is part of the site build and is cached for offline access after the first successful load.

## Inventory

The main sheet opens a side inventory drawer. Players can create custom Ability, Item, and Weapon cards, or browse the SRD catalogue and add base records to the active character. Added cards are included in character/library JSON backups and remain stored locally.

Older character saves are migrated when loaded: legacy inventory text entries and inventory-weapon rows are converted into cards without deleting the original fields.

## Attribution and license

This product includes materials from the Daggerheart System Reference Document 2.0, © Critical Role, LLC. under the terms of the Darrington Press Community Gaming (DPCGL) License. More information can be found at https://www.daggerheart.com.

The upstream structured transcription adapts SRD 2.0 and documents formatting and extraction corrections, renamed Witch subclass labels, and consolidated records. This app further normalizes and structures those records for search, filtering, and character inventory use. These modifications are acknowledged; the project does not claim the text is unmodified.

Sources:
- [Official Daggerheart SRD](https://www.daggerheart.com/srd/)
- [Daggerheart SRD 2.0 PDF](https://www.daggerheart.com/wp-content/uploads/2026/08/DH_SRD_2_2026_08_25.pdf)
- [Darrington Press Community Gaming License 2.0](https://darringtonpress.com/license/)
- [Structured SRD 2.0 JSON transcription](https://github.com/JHerrin00/daggerheart-srd-2.0/tree/main/.build/03_json)

The app uses text and mechanical attributes only. It does not include official illustrations, logos, scans of the cards, or proprietary card trade dress. Rights to Public Game Content remain with Darrington Press / Critical Role as stated in the DPCGL.

## Current scope

Includes a responsive character sheet, multiple local characters, local autosave, JSON backup/restore, offline app-shell and catalogue caching, custom card inventory, searchable SRD 2.0 catalogue, category filters, and domain-card sorting. Dice rolling, automated progression, and multiplayer are not implemented yet.
