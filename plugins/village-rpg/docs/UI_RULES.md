# UI rules — what is on screen, and when

Every new screen element, hint or dialog in Village RPG follows these rules.
They exist because a playtest found the game hard to learn: a paragraph of
key bindings sat on screen all the time while the actual target of a key
press was unclear.

## 1. Always on screen: state, never instructions

Persistent HUD shows only what the player needs at a glance, all the time:
clock, weather, stamina, gold, selected seed, goods, the first-day goals (until
done) and the status summary (ruộng, xưởng, việc nhờ, ngọn đèn — toggle **I**).

- **No paragraphs of instructions in the persistent HUD.** Key lists live in
  the help panel (**H**). The HUD keeps one small way in: a `H` keycap.
- A first visit gets one toast pointing at **H**, once (`helpTipShown`).

## 2. Instructions appear where and when they apply

- **Prompts by the target.** The tile, resident or object that E / a click
  will act on shows a prompt next to it: a keycap (`E` with the keyboard,
  `Click` with the mouse) + the action in bold + detail. Info-only states (a
  growing crop) show the detail with no keycap — never show a key that does
  nothing.
- Hint text names the action, not the input ("Cuốc đất", not "E / click để
  cuốc"); the keycap carries the input, so it matches how the player plays.
- Refusals explain what to do next ("Hết hạt — mua ở chỗ Già Pell").

## 3. Every action has a visible key

- Each feature is reachable from the keyboard, and its key is shown where the
  feature is offered: seed numbers on the seed bar, `(T)` on menu items,
  `Esc` on the Menu button tooltip, keycaps in prompts and panels.
- New keys are added to the H panel (`KEYS` in `GameScreen.tsx`) in the same
  change.

## 4. The keyboard target follows fixed, visible rules

In order: a free cursor (Shift + direction) → a resident within reach → the
tile in front, if there is something to do there → the plot tile you stand
on → nothing. The tile in front is outlined faintly, the chosen target in
gold (cursor in blue), a dotted line joins you to it, and the prompt sits on
it. Do not add guesses ("nearest thing around") that make the target jump.

## 5. Timers are drawn on the thing that is waiting

Remaining time shows on the crop, workshop or bare node itself (toggle
**V**): white = growing, amber = growing but not watered today, ✓ = ready.
Totals belong in the status panel, not in toasts.

## 6. Toggles and preferences

- Optional overlays (timers **V**, status **I**, FPS **F3**) are toggles and
  remember their state per device (not in the save).
- Test tuning (**P**) is per device, never in the save, and while active the
  clock bar shows `»`.

## 7. Dialogs

One dialog at a time; opened from the keyboard it takes focus, from the mouse
it leaves keys on the game (Tab hands them over). Esc closes, then opens the
menu. Text fields keep their own keys.

## Look (0.7)

- Panels share one frame (`panel` in `ItemTooltip.tsx`): dark gradient, thin gold line, gold corner brackets, no rounded corners. New panels use it; do not invent a new border.
- Items carry a rarity (`goods.json`): the name, the card's frame glow and the slot edge take its colour (`farm/rarity.ts`). Item cards group lines under ĐẶC TÍNH / THÔNG TIN / NGUỒN GỐC / SỬ DỤNG; add new labels to the group map in `farm/ui.tsx`.
- The game view defaults to the Pixel style (drawn at one pixel per CSS pixel and enlarged without smoothing, every sprite outlined). In-canvas text is baked at a larger size so it stays readable; keep text out of sprites.

## Layout (1.4)

Six zones, 12 px margin, the middle of the screen stays free for the world.

- Top left: avatar (38 px, click opens the character sheet) with the level and hard-status icons under it, and beside it the name, gold and two thin bars. Under that, one goal line (10 px, key G).
- Top centre: the clock (22 px, icons and numbers, text in tooltips). What waits for the player (ripe crops, thirsty plots, finished workshops) is only in the status list (I); there is no second always-on strip repeating it.
- Top right: a slim cluster (status dot, save, update when there is one, menu) and under it the minimap (150 px by default, resizable from its bottom-left corner) with the area name and the camera rotation buttons beneath it.
- Bottom centre: the hotbar. Bottom right: five 28 px buttons (bag B, build K, codex N, status I, goals G), each showing its key.
- The bag opens above the toolbar and may stay open with any panel except the menu. The status list (I) opens under the goal line. Both start closed.
- Text is for tooltips; the screen carries icons and numbers.
