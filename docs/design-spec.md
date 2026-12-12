# Storage Volume Waste Review design specification

Use the screenshots as the visual reference (to be captured from the reference app, see `lovable-prompt.md`). The desktop frame is **1440 x 900 CSS pixels**; adapt it to your laptop while keeping the layout and content readable. Follow `candidate-brief.md` for functionality.

## Layout

- **Shell:** 200 px sidebar, 68 px top bar. Navigation (Dashboard, Volumes, Waste review, Snapshots, Savings, Settings), unrelated controls, and the assessment date are decorative.
- **Content:** 34 px horizontal padding, 36 px top padding. Title, description, global counts, then table.
- **Table:** tier dropdown and result count above; scrolling body, sticky column header. Columns: Volume / Region / Savings tier / Finding / Review status / Details. Widths: 29 / 14 / 12 / 27 / 12 / 6%. Wrap names and explanations. Footer explains that reviews preserve the savings tier and change nothing in AWS.
- **Drawer:** 428 px wide, opening from the right as a modal. Scrollable content; review action stays in the footer. Close button and Escape dismiss it and restore focus to the table.

## Style

Use a system sans-serif font, or Inter if installed. Equivalent local icons are fine; no remote assets are required.

| Element                      | Colors                                                               |
| ---------------------------- | -------------------------------------------------------------------- |
| Backgrounds                  | Page `#0b1220`; sidebar `#0e1726`; table `#111c2c`; drawer `#111d2e` |
| Text and borders             | Main `#e9eff7`; secondary `#a1b1c5`; borders `#263447`               |
| Action and active navigation | Teal; button fill `#76dacf`, label `#082a31`                         |
| Major badge                  | Text `#ff8e9f`; fill `#392230`                                       |
| Significant badge            | Text `#ffbe83`; fill `#392c26`                                       |
| Moderate badge               | Text `#e8d585`; fill `#343225`                                       |
| Minor badge                  | Text `#80d5c3`; fill `#203830`                                       |
| Reviewed                     | `#84c9b5` with a check icon                                          |

- **Type:** page title 29 px, drawer title 22 px, both weight 600; table and drawer copy 12 px with readable line spacing.
- **Shape:** surfaces 10 px radius; inputs and buttons 6-7 px.
- **Height:** rows at least 58 px, growing with content; filter 40 px; primary action at least 44 px.

Label the savings tier with text and color. Keep review status separate. Use visible keyboard focus and labeled controls.

## Formatting

- Show UTC calendar dates, e.g. 11 Feb 2026. "Not available" means no timestamp was supplied; it does not prove the volume was never attached.
- Show money as USD with no decimals for values of $10 or more and two decimals below, e.g. `$1,480` and `$0.64`. Label it "per month" and "estimated" for savings.
- Show size as GiB with thousands separators, e.g. `2,048 GiB`.
- A null name renders as "Unnamed volume" in secondary text, with the volume ID shown beneath it in the table.

## Reference states

| Screenshot | Appearance                                         |
| ---------- | -------------------------------------------------- |
| table      | 12 volumes, 10 needing review; drawer closed       |
| review     | Analytics Scratch 01; Major evidence; empty note   |
| validation | Blank-note error beside input                      |
| saving     | Note retained; progress shown; submission disabled |
| save-error | Note retained; error and retry available           |
| reviewed   | Evidence retained; saved note; 9 needing review    |
| loading    | Skeleton rows; global counts unknown               |
| empty      | Empty dataset; both global counts zero             |
| load-error | Error and retry; global counts unknown             |

The empty reference uses simulated empty data. An empty filtered result may still have nonzero global counts.
