# Art rules — how every sprite in Village RPG is drawn

Status: **direction A chosen** (pixel art). Characters, residents' portraits and monsters follow R1–R4 since 0.9 (`game/pixel.ts`, `game/pixelChar.ts`, `game/pixelMonster.ts`, `game/portrait.ts`); one art pixel is **1 screen pixel** (not 2) so figures keep ~58 px height with more detail. Props, ground and trees are still vector. Original status: **proposal for review** (drafted with samples; nothing in the game
follows rules R2–R4 yet). Sections 1–2 are the evidence, 3 is the rule set,
4 is the checklist, 5 the migration plan.

## 1. What we looked at

Guidance found by web search (general, not a breakdown of any one game):

- Tile size sets sprite size; a character fills **1.5–2× the tile height**.
  Top-down/iso RPGs sit at 16 or 32 px grids; pick one base grid and keep it
  for every asset.
- A shared palette across the whole game keeps it coherent; more than ~16
  colours on one sprite is usually too many.
- Pick one outline approach and keep it. Pixel artists use the **2:1 line**
  (not true 30°) for isometric edges because it gives clean diagonals.
- Telegraphs: attacks should never come without warning; **colour and shape
  mean one thing for the whole game**, and escalation (enraged phase) changes
  pulse rate or saturation, not the meaning of the colour. Players complain
  when the radius of an attack cannot be read from the animation.

Sources: [tile-size guide](https://freegamesprites.com/news/tile-size-2d-game-pixel-art-guide) ·
[LPC style guide](https://lpc.opengameart.org/static/LPC-Style-Guide/build/styleguide.html) ·
[iso pixel art fundamentals](https://pixelparmesan.com/fundamentals-of-isometric-pixel-art/) ·
[Slynyrd pixelblog (iso)](https://www.slynyrd.com/blog/2022/11/28/pixelblog-41-isometric-pixel-art) ·
[enemy attacks and telegraphing](https://gamedeveloper.com/design/enemy-attacks-and-telegraphing) ·
[telegraph shape language](https://gamineai.com/blog/enemy-telegraph-shape-language-top-down-boss-fights-fast-visual-consistency-audit-2026) ·
[readability in ARPGs](https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs).

From general knowledge of the genre (not from those searches, treat as
opinion): Stardew-style farm sims keep characters ~16×32 on a 16 px grid with
flat colour blocks and a dark selective outline; Moonlighter and Eastward use
more colours but still hard pixel edges and strong silhouettes; Hades-style
action games colour every telegraph and keep enemy silhouettes distinct from
the floor.

## 2. Review of our current assets

Measured on the 1× renders (`characterSprite`, `monsterSprite`).

| Area | Now | Verdict |
| --- | --- | --- |
| Grid | Tile 64×32 (2:1). Hero 30×57 px (1.8× tile height). | Good. Matches the 1.5–2× guidance. |
| Pixel edges | Drawn with vector paths and gradients; edges are anti-aliased, then an outline is stamped. At `PIXEL_SCALE=1` it looks soft up close. | Weak. Not pixel art; curves and gradients blur at small size. |
| Palette | Free hex per sprite, gradients on slimes, wraiths, golem glows. No shared palette. | Weak. Hard to keep new assets consistent. |
| Outline | One 1 px dark brown for all (`#1a110c`). | Mixed. Consistent but pure dark; selective, tinted outlines read richer. |
| Shading | Mostly flat plus a gradient; no fixed light direction. | Weak. Shading differs sprite to sprite. |
| Silhouettes | NPCs now differ (build, hat, prop). Slime, wolf, frost wolf, ember wolf share silhouettes (tints only). Bone archer and knight share a body. | OK for NPCs, weak for monster families. |
| Characters | Player + 8 residents with distinct props (0.9). Player has drawn action poses. | Good. Detail at 1× is limited (faces are 2 px eyes). |
| Telegraphs | Colour by attack type with a sign and name (0.9). | Good. Needs written rules (R7) so new attacks stay consistent. |
| Animation | Walk 8 frames, idle 1 frame + bob; monsters 4 frames; actions by pose sprites. | Fine. Idle is stiff; monsters have no hurt or attack frames. |

Automatic snapping does not fix this: downscaling the current sprites to half
size and quantising to 20 colours (sheet "snapped" in the review canvas)
loses faces and props. The look has to be **drawn on the grid**, like the
hand-built samples.

## 3. Rules

**R1 Grid and size.** One art pixel = 2 screen px (today `PIXEL_SCALE` is 1 and sprites are
drawn at screen resolution; the proposal draws at half resolution and scales 2×). Tile = 32×16 art px (2:1). Native sizes: humans 16×28; small
monsters 12–18 wide; medium 20–26; large 30–40; bosses 40+. Characters stand
1.5–2× tile height. Never scale a sprite by a non-integer factor.

**R2 Palette.** One shared palette of at most 48 colours (`docs/palette.md`
when adopted). A sprite uses at most 16. No gradients, no anti-aliasing, no
alpha except for glows and shadows.

**R3 Ramps.** Every material is a 3-tone ramp: light, mid, shadow. Light tones
shift warm (toward yellow), shadows shift cool (toward purple). No pure black
or pure white; the darkest is a purple-black, the lightest a warm cream.

**R4 Outline and light.** One 1 px outline outside the silhouette, in a darker,
cooler tint of the neighbouring colour (selective outline), never inside
except to separate limbs. Light comes from the **top-left**: highlights top
and left, shadows bottom and right. Every sprite has a 1-tone ground shadow.

**R5 Silhouette.** Each monster family and each resident reads in a flat
black fill at 1×: different height, width, head shape, or a prop that breaks
the outline. Tints are for variants of the same family only (frost wolf), not
for a different threat.

**R6 Animation.** Idle: 2 frames, 0.5 s each. Walk: 4–8 frames driven by
distance. Attack: anticipation 2–3 frames (≥0.45 s for normal attacks,
≥0.8 s for heavy ones), strike 1–2 frames, recovery 2 frames. Hit: 2 white
frames and a 1-px recoil. Death: 3 frames then fade. Keep eyes readable on
every frame.

**R7 Telegraph language.** Fixed meaning for the whole game:
red circle = swing; orange circle with crack = slam; yellow line + landing
circle = leap; pink rectangle = charge; purple line or fan = projectiles;
violet ring = summon. A telegraph fills toward the moment of impact and
matches the real hit area. A new attack type needs a new colour **and** shape,
never a reused one. Enrage raises pulse rate and saturation, never changes the
colour. No enemy hits without a telegraph.

**R8 Identity of characters.** A resident is recognised by three things:
silhouette (build, hat, robe), a dominant colour block, and a prop. Two
residents must not share two of the three. The player is the only one with
orange hair and a green cape.

**R9 Icons.** 16×16 art px for items and skills, same outline and light rules;
rarity is shown by the border colour, not by recolouring the icon.

**R10 Files.** Sprites stay in code (`game/sprites.ts`) until a sheet exists;
real art arrives as Aseprite sheets with tags `idle`, `walk`, `attack`, `hurt`,
`death` (see `game/anim/aseprite.ts`), 1× PNG with no scaling.

## 4. Review checklist

1. Black-fill test: can you tell it from every other sprite at 1×?
2. Colour count ≤ 16, all from the shared palette?
3. Light from top-left, outline selective, ground shadow present?
4. Integer scale only; no soft edges?
5. Telegraph colour and shape match R7 and the real hit area?
6. Eyes and weapon readable in every frame?
7. Side by side with the hero, is the size class right (R1)?

## 5. Migration plan (if the rules are accepted)

1. Build the shared palette and a sprite helper (shaded ellipse, shaded box,
   selective outline) in code, as in the review samples.
2. Redraw in this order: hero, slime, wolf, bat, skeleton (one by one, same
   helper), then NPCs, then bosses.
3. Add idle and hurt frames for monsters.
4. Keep the current art as a quality option (`village-rpg:pref:style`) until
   the new set is complete.
