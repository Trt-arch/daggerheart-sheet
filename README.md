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

The current catalogue contains **918 records**:

| Category | Records |
|---|---:|
| Domain cards (including Dread) | 210 |
| Classes | 13 |
| Subclasses | 26 |
| Ancestries | 24 |
| Communities | 15 |
| Transformations | 6 |
| Weapons | 315 |
| Armor | 69 |
| Items | 120 |
| Consumables | 120 |
| **Total** | **918** |

Each subclass record groups its Foundation, Specialization, and Mastery progression features together. Domain cards can be sorted by level ascending, level descending, or alphabetically (A–Z / Z–A). All catalogue categories can be searched by name, rules text, domain, class, trait, feature, and relevant metadata.

The catalogue can be browsed without an external API. Its JSON file is part of the site build and is cached for offline access after the first successful load.

## Inventory

The right-side card drawer has four views: **Inventory**, **Card database**, **Vault**, and **Trash**. Cards added from the database are stored on the active character and included in JSON backups.

- Use the quill/edit icon on an inventory card to change its name, descriptive text, metadata, and mechanical feature text. Edit, Vault, and Delete are compact icon-only controls arranged on the top row of each card.
- Use **Custom card** beside Card database to choose a blank Item, Domain card, Consumable, Weapon, or Armor. The new card opens directly in edit mode.
- Card text supports bold emphasis for source markers such as `_Illusion:_` and `**Spend 2 Hope**`.
- Inventory cards can have optional custom artwork. Artwork is presented as a portrait card face, with the category, title and subtitle layered over the image and rules text in readable panels below. Images are resized and compressed to WebP (maximum 220 KB each), stored locally with the character, and included in JSON exports/imports. A 3.5 MB guard helps prevent the character library from exceeding browser localStorage capacity.
- The maximum Health boxes selector is located beside the Health track rather than in the character toolbar.
- Move any card, including domain cards, into the Vault to keep it without showing it in the active inventory.
- Delete moves a card to Trash instead of immediately erasing it. Cards can be restored or permanently deleted from Trash.
- The former custom Ability, Item, and Weapon creation buttons have been removed. Existing custom cards from older saves are retained and remain editable.
- Existing character saves are migrated when loaded. Older transformation cards are converted to feature-only cards and their transformation questions are removed; their existing card locations default to Inventory.

## Level Up page

A responsive Level Up page is appended after the main sheet on desktop and is available as a third page tab on smaller screens. It follows the supplied three-tier reference:

- **Tier 2 (levels 2–4):** level 2 bonus Experience at +2, +1 Proficiency, and two selectable advancement options.
- **Tier 3 (levels 5–7):** level 5 bonus Experience at +2, trait-mark clearing, +1 Proficiency, and two selectable options, including subclass upgrade, Proficiency increase or multiclass.
- **Tier 4 (levels 8–10):** level 8 bonus Experience at +2, trait-mark clearing, +1 Proficiency, and two selectable options.

Each tier saves its selected options and the associated trait, Experience, domain-card, and multiclass notes with the character. The Tier 3/4 clear-trait-marks action also clears the trait marks on the main sheet. Subclass upgrade and multiclass choices are mutually exclusive within a tier; multiclass can only be selected once across Tiers 3 and 4.

The Health track is fixed at 12 boxes. There is no maximum-HP selector.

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
