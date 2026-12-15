# Bug log

## 2026-12-15: card ability rolls and general sweep

**How it was tested.** A headless browser opened every ability in the card database (387: domain, class and subclass cards) with 6 parallel runs, using a fresh character each time (Hope 3, Stress 2, Hit Points 2, Knowledge starred). For each ability it checked the cost checkboxes, the roll button state, the dice total and outcome text, the Success/Failure verdict, Hope/Stress/Hit Point changes saved to the sheet, "Used" marks, damage dice count and damage range. Extra checks: export/import round trip, long rest, shortcuts while typing, theme switching, drawers, experiences plus ability rolls.

**Result.** 349 abilities rolled, 2 correctly blocked (cost not payable), the rest are abilities with no roll. No wrong totals, outcomes, resource changes or used marks were found on the sweep itself.

| # | Bug | Where | Fix |
|---|-----|-------|-----|
| 1 | Closing the roller while the dice were still rolling (Esc or **R**) lost the result: no Hope gain, no Stress clear, no "on a success" cost. | `DiceRoller.tsx` | The pending result is finished immediately when the roller closes. |
| 2 | An ability opened from a card in the inventory drawer put the roller *behind* the modal drawer, so it could not be clicked. Same for **R** and **E** while the drawer was open. | `App.tsx` | Opening an ability, the roller or Rest closes the inventory and journal drawers. |
| 3 | Abilities without a Spellcast Roll (just "Use ...") still showed the dice, trait picker, experience checkbox, Roll with and Modifier, which do nothing for them. | `DiceRoller.tsx` | These controls are hidden for non-roll abilities. |
| 4 | Abilities without a Spellcast Roll that deal damage could never roll it ("Roll damage" needed a duality roll that cannot happen). | `DiceRoller.tsx` | "Roll damage" appears after the ability is used. |
| 5 | A critical roll on a spellcast ability with no preset difficulty did not count as a success, so "on a success" costs asked for confirmation instead of being paid. | `DiceRoller.tsx` | A critical counts as a success when the target is unknown. |

**Checked and fine:** export and import keep portrait and settings; long rest clears Hit Points, Stress and used abilities; **I/J/R/E** are ignored while typing; all four colour themes and light mode produce no console errors; no page errors anywhere during the sweep.

**Notes (not bugs).** A critical roll adds the damage die's maximum to ability damage (by design). Stale ability names in `usedAbilities` (for example after a card is edited) are harmless and not cleaned up.
