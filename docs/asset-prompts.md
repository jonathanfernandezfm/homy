# AI generation prompts for Homy's missing assets

Companion to [`assets-needed.md`](./assets-needed.md): one prompt per asset listed there, in the
same order. Sizes, file paths and where each file plugs in live in that document, not here.

For ChatGPT, every prompt is already expanded and paste-ready in
[`asset-prompts-chatgpt.md`](./asset-prompts-chatgpt.md); change a style rule here first, then
there.

The prompts are tool-agnostic plain English. Every prompt is **the style block + one subject
line** — never the subject line alone, or the set stops looking like one set.

## Rules before generating anything

1. **Never name a studio, film, artist or character** in a prompt. Describe the look generically.
   See the legal note in [`research/asset-sources.md`](./research/asset-sources.md).
2. **Check the generator's terms** allow commercial use of outputs on the plan being used.
3. **Lock the style with a reference image, not with words.** Generate the two mascots (section M) and
   three chore icons first, pick the ones that are right, and feed them as the style/image
   reference for every later generation (`--sref`, "reference image", "style transfer", whatever
   the tool calls it). Words alone drift within ten images.
4. **Do not ask for transparency.** Most generators fake it with a painted checkerboard. Ask for a
   flat, plain `#F7F1DF` cream background, generate at 1024 × 1024 or larger, then cut the
   background out and downscale to the target size.
5. **No text, ever.** Reject any output with letters, numbers or signature-like squiggles.
6. **One subject per image.** Sheets of many icons come out inconsistent in scale and cannot be
   cropped to one visual weight.
7. Generate 4+ candidates per asset and pick; judge the chore icons **side by side at 64 px**,
   the size they are actually seen at.

## Style block (prefix for every prompt)

> Hand-painted gouache illustration, soft visible brush texture, slightly uneven hand-drawn
> edges, no outlines or only faint darker-tone contour, flat soft lighting with one gentle
> highlight and one soft shadow tone, matte finish. Cozy cottage apothecary mood, warm and calm.
> Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal
> (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream paper
> (#F7F1DF), dark green-black ink (#2C3527). Single centered subject, simple rounded chunky
> shapes, readable at very small size, generous empty margin around the subject, plain flat
> cream (#F7F1DF) background, no ground shadow, no text, no letters, no border, no frame.

## Negative prompt (where the tool supports one)

> text, letters, numbers, watermark, signature, logo, photo, photorealistic, 3D render, glossy,
> plastic, neon, gradient background, checkerboard, drop shadow, frame, border, multiple
> objects, clutter, thin lines, pixel art, anime character, human face, hands

## M. The two mascots (generate first — they anchor everything)

Homy has two mascots, modelled on the owner's two real cats: a brown tabby and a calico. Attach
the matching photo as a **character/image reference** alongside the prompt whenever the tool
allows it — the words below get the coat right, the photo gets the cat right.

Markings are deliberately **simplified to a few bold shapes**. A realistic tabby coat turns into
noise below 100 px; three forehead stripes read as "tabby" at any size.

> **Open design consequence:** the app currently ships one black cat as SVG
> (`src/ui/illustrations/cat.tsx`, the `cat` colour token, and the "black cat" wording in the
> research notes). Once painted mascots exist, that component either renders these images or is
> redrawn as the two cats. Until then the app and its icon show different cats.

**Character sheet T — the tabby. Reuse verbatim:**

> a small original brown tabby cat character with a very round head and large upright
> triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold
> simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one
> dark line running back from the outer corner of each eye, three broad stripes on each side of
> the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest,
> large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small
> brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple
> chunky body, no mouth detail, alert and curious expression

**Character sheet C — the calico. Reuse verbatim:**

> a small original calico cat character with a very round head and upright triangular ears,
> mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering
> one ear and the eye below it, a ginger orange patch (#C8813F) covering the other ear, a wide
> white blaze down the middle of the face, white muzzle, chest and paws, two large black patches
> and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose,
> round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E)
> bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression

Keep the patch layout **identical in every calico prompt** (black on the viewer's left ear and
eye, ginger on the viewer's right ear). A calico whose patches move between images reads as a
different cat each time; add "black patch on the left side of the face as seen by the viewer" if
the tool keeps mirroring it.

Poses follow the three the app uses (`MascotPose` in `cat.tsx`). Each cat has a home pose that
suits it, plus one shared image for the moments that deserve both:

| Pose | Who | Subject line |
|---|---|---|
| `peeking` | tabby | [sheet T], only head and two front paws visible, peeking over a straight horizontal edge, paws hooked over the edge, ears up, eyes wide open and curious |
| `sleeping` | calico | [sheet C], curled into a tight round ball with front paws tucked together, tail wrapped around the front, eyes closed as two short flat lines |
| `sitting` | both | two cats sitting side by side facing the viewer, leaning gently against each other: on the left [sheet T], on the right [sheet C], both with eyes closed in two small content upward arcs, tails curled around their front paws |
| `sitting` (single) | either | [sheet T or C], sitting upright facing the viewer, tail curled around the front paws, eyes closed in two small content upward arcs |

Two-character prompts are where generators swap markings between cats. Generate each cat alone
first, approve one image of each, and pass **both** as references for every shared image. If the
tool still blends them, generate the two singles and composite them side by side instead.

## 1. App icon — `assets/icon.png`

> [style block, but replace the background sentence with: "full-bleed solid sage green (#E4ECCB)
> background filling the whole square, no transparency"] two cat heads close together, cheek to
> cheek, facing the viewer, heads only with bow ties just visible at the bottom, large in frame,
> centered: on the left [sheet T], on the right [sheet C], eyes open, bold simple shapes that
> still read at 48 pixels

Square, no rounded corners in the artwork — the OS applies the mask.

Check the result at 48 × 48 before accepting it. If two heads turn to mush, fall back to one:
`[sheet T], head and shoulders only, facing the viewer, large in frame, centered` — the tabby's
forehead stripes survive downscaling better than the calico's patches.

## 2. Android adaptive icon foreground — `assets/adaptive-icon.png`

Do not generate separately. Take the chosen app icon output, cut the cat out, and scale it to sit
inside the central 66 % of a transparent 1024 × 1024 canvas. The `#E4ECCB` background is already
set in `app.config.ts`, so the two icons match by construction.

## 3. Splash image — `assets/splash.png`

> [style block] two cats sitting side by side facing the viewer, leaning gently against each
> other: on the left [sheet T], on the right [sheet C], tails curled around their front paws,
> eyes closed and content, two small sage green leaf sprigs rising symmetrically behind them,
> compact composition slightly wider than tall

This is the shared `sitting` image with sprigs; reuse that output as the reference.

Cut out to transparent; it is drawn 180 dp wide on the `#F7F1DF` splash background, so export
720 px wide.

## 4. Web favicon — `assets/favicon.png`

Do not generate. Downscale the app icon to 48 × 48. If the cat turns to mush, crop tighter to the
face before downscaling.

## 5. Notification status-bar icon — `assets/notification-icon.png`

Generators are bad at this; **prefer tracing the mascot head from the existing SVG** and
exporting it pure white on transparent. A silhouette has no coat, so one cat head stands for
both mascots. If generating anyway, drop the style block entirely:

> minimal flat icon, solid pure white silhouette of a round cat head with two short triangular
> ears, two small round eye holes cut out, no other detail, thick bold shapes, no thin strokes,
> no gradients, no texture, centered on a plain solid black background

Then convert black to transparent and verify every stroke is at least 6 px thick at 96 × 96.

## 6. Widget preview — `assets/widget-preview/quick-log.png`

Do not generate: a generator cannot draw UI without inventing text. Two honest options:

- **Screenshot** the real widget on a device at 2 × 2 cells and cut the wallpaper out.
- **Composite** a textless showcase: a rounded 2 × 2 grid of four tinted tiles (`#E4ECCB`,
  `#D6E8E4`, `#FCF8EC`, `#E4ECCB`), each holding one finished chore icon — `dishes`, `broom`,
  `watering-can`, `pet-bowl` — on a transparent background.

## 7. Quick-action icons — `assets/shortcuts/*.png`

Launcher shortcut icons are tiny and masked; keep them bolder and simpler than the chore icons.
Artwork inside the central 66 % of a transparent 432 × 432 canvas.

| File | Subject line |
|---|---|
| `scan.png` | a chunky rounded-square sticker with a simple abstract pattern of nine large square blocks suggesting a scan code, not a real code, in deep forest green on cream, one corner of the sticker peeling up slightly |
| `chore-1.png` | a single bold check mark painted in cream on a solid rounded sage green (#6E8740) circle |
| `chore-2.png` | a single bold check mark painted in cream on a solid rounded teal (#3A7B7E) circle |
| `chore-3.png` | a single bold check mark painted in cream on a solid rounded marigold (#E39A3B) circle |

The three chore slots are published at runtime for whatever the favourites are, so they cannot
depict a specific chore — only the slot.

## 8. Painted chore icons — `assets/chore-icons/<icon-key>.png` (36)

Prompt = style block + `a single [subject], three-quarter front view, filling about 70 % of the
frame`. The **lead hue** column spreads the palette across the set so a grid of tiles does not
turn into a wall of green; the object takes that hue, with cream and ink as secondary tones.

Generate all 36 with the same reference images, seed settings and framing, in one sitting.

### Catalog icons (24)

| Key | Subject | Lead hue |
|---|---|---|
| `dishes` | short stack of three round plates with a bowl on top and one soap bubble | teal |
| `cooking-pot` | round lidded cooking pot with two side handles and a small curl of steam | terracotta |
| `fridge` | two-door upright refrigerator with rounded corners and simple bar handles | teal |
| `table` | small round wooden dining table with a folded cloth lying on top | marigold |
| `trash` | lidded kitchen waste bin with a tied bag edge showing under the lid | sage |
| `washing-machine` | front-loading washing machine with a round porthole door and one dial | teal |
| `hanger` | wooden clothes hanger with a simple shirt hanging from it | sage |
| `iron` | classic clothes iron seen from the side with a rounded handle | terracotta |
| `broom` | straw broom with a wooden handle, bristles fanned out, leaning diagonally | marigold |
| `vacuum` | upright vacuum cleaner with a rounded body and a tall handle | teal |
| `mop` | string mop standing in a round bucket | sage |
| `duster` | feather duster with a short wooden handle and a fluffy rounded head | marigold |
| `window` | four-pane cottage window with a wooden frame and one small shine mark on the glass | teal |
| `bed` | simple bed seen from the front corner with a plump pillow and a folded-back blanket | sage |
| `toilet` | toilet seen from a front three-quarter angle, lid closed, rounded shapes | cream with teal shadow tones |
| `shower` | round shower head on a curved pipe with five chunky water drops falling | teal |
| `watering-can` | rounded metal watering can with a long spout and a rose head | sage |
| `recycling` | open crate holding a glass bottle, a tin can and a folded paper | sage |
| `lawn` | simple push lawn mower on a small tuft of grass | terracotta |
| `pet-bowl` | round pet food bowl filled with kibble, a small bone shape painted on the side | terracotta |
| `dog-walk` | coiled dog leash with a clip, lying next to a small round collar | marigold |
| `litter-box` | rectangular cat litter tray with sand and a small scoop resting on the rim | teal |
| `groceries` | paper grocery bag with a baguette, leafy greens and a carrot sticking out | marigold |
| `mailbox` | rounded-top post mailbox on a short post with its small flag raised | terracotta |

### Generic icons (12)

| Key | Subject | Lead hue |
|---|---|---|
| `sparkle` | one large four-point sparkle with two tiny sparkles beside it | marigold |
| `leaf` | single broad leaf with a simple centre vein on a short stem | sage |
| `heart` | plump rounded heart | terracotta |
| `star` | chunky five-point star with softly rounded tips | marigold |
| `box` | closed cardboard box with a strip of tape across the top | marigold |
| `car` | small rounded compact car seen from the side | teal |
| `baby` | baby bottle with a rounded teat next to a small rattle | teal |
| `book` | closed hardcover book with a ribbon bookmark hanging out | terracotta |
| `wrench` | chunky open-ended wrench lying diagonally | teal |
| `lightbulb` | round lightbulb with a simple glowing filament and a threaded base | marigold |
| `bottle` | stoppered apothecary glass bottle, half full, with a blank cream label | sage |
| `cat` | [sheet T], head only, facing the viewer, eyes open | grey-brown tabby with terracotta bow |

### After generating

1. Remove the background, trim, then centre each icon on a transparent 512 × 512 canvas with the
   **same padding for all 36** — equal visual weight comes from this step, not from the prompt.
2. Export a 128 × 128 variant per icon for the sticker document's data URIs.
3. Line all 36 up on `#F7F1DF` and on `#E4ECCB` at 64 px and replace any that look heavier,
   lighter, more detailed or more saturated than their neighbours.

## Optional: decorative botanicals

Only if the hand-written SVG sprigs are being replaced (a design decision — see
`assets-needed.md`).

> [style block] a single slender herb sprig with seven small rounded leaves on a gently curved
> stem, sage green with one darker forest green shadow tone

Vary the subject for a set: `eucalyptus stem with round leaves`, `lavender stem with a small
purple-grey flower head`, `fern frond`, `olive branch with two olives`, `chamomile stem with one
flower`.
