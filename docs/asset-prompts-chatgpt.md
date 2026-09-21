# ChatGPT prompts for every Hofy asset

Every prompt below is complete and self-contained: paste it as-is. Generated from the same style
block, character sheets and subject tables as [`asset-prompts.md`](./asset-prompts.md), which
explains the reasoning; sizes and where each file plugs in are in
[`assets-needed.md`](./assets-needed.md).

## How to run this in ChatGPT

1. **Order matters.** Do section A first and approve one image of each cat. Those two images are
   the reference for everything with a cat in it.
2. **Attach what the prompt asks for.** Prompts 1–2 want the cat photo; every later cat prompt
   wants the two approved mascot images. ChatGPT only sees attachments in the message they are
   sent with, or earlier in the same chat.
3. **One chat per section.** Style drifts over a long chat. For section E (chore icons), work in
   batches of about ten per chat and start each new chat by attaching two or three approved
   icons, so the "match the reference" sentence in each prompt has something to match.
4. **Transparency.** ChatGPT can return a real transparent PNG when asked, which these prompts
   do. Open the download and check: if the background is a painted checkerboard or white, reply
   "regenerate with a real transparent background", or remove it afterwards.
5. **Output is 1024 × 1024.** Downscale and pad to the target sizes in `assets-needed.md`; give
   all 36 chore icons the same padding.
6. Reject anything with text in it, and judge icons side by side at 64 px.
7. Four assets are **not generated** (adaptive icon, favicon, widget preview, and ideally the
   notification icon) — see the last section.

## A. The two mascots (do these first)

### 1. `mascots/tabby-sitting.png`

Attach: the tabby photo.

```text
Create an image of a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression, sitting upright facing the viewer, tail curled around the front paws, eyes open. Use the attached photo of my tabby cat as the reference for the markings, eye colour and face, but simplify the coat into a few bold shapes as described. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 2. `mascots/calico-sitting.png`

Attach: the calico photo.

```text
Create an image of a small original calico cat character with a very round head and upright triangular ears, mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering the ear and eye on the left side of the image, a ginger orange patch (#C8813F) covering the ear on the right side of the image, a wide white blaze down the middle of the face, white muzzle, chest and paws, two large black patches and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose, round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E) bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression, sitting upright facing the viewer, tail curled around the front paws, eyes open. Use the attached photo of my calico cat as the reference for the patch layout and face, but simplify the coat into a few bold shapes as described. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

Approve one of each before going on. From here, "the two mascot images" means these two.

## B. Mascot poses

### 3. `mascots/tabby-peeking.png`

Attach: the approved tabby image.

```text
Create an image of a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression, with only the head and two front paws visible, peeking over a straight horizontal edge, paws hooked over the edge, ears up, eyes wide open and curious. Nothing below the edge. Use the attached mascot image as the exact reference for this cat. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 4. `mascots/calico-sleeping.png`

Attach: the approved calico image.

```text
Create an image of a small original calico cat character with a very round head and upright triangular ears, mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering the ear and eye on the left side of the image, a ginger orange patch (#C8813F) covering the ear on the right side of the image, a wide white blaze down the middle of the face, white muzzle, chest and paws, two large black patches and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose, round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E) bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression, curled into a tight round ball with front paws tucked together, tail wrapped around the front, eyes closed as two short flat lines. Use the attached mascot image as the exact reference for this cat. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 5. `mascots/both-sitting.png`

Attach: both approved mascot images.

```text
Create an image of two cats sitting side by side facing the viewer, leaning gently against each other. On the left: a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression. On the right: a small original calico cat character with a very round head and upright triangular ears, mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering the ear and eye on the left side of the image, a ginger orange patch (#C8813F) covering the ear on the right side of the image, a wide white blaze down the middle of the face, white muzzle, chest and paws, two large black patches and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose, round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E) bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression. Both have their eyes closed in two small content upward arcs and their tails curled around their front paws. Use the two attached mascot images as the exact reference for each cat; keep their markings separate and do not blend them. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Landscape 3:2 image, transparent background, the pair centered with a generous empty margin on all sides.
```

### 6. `mascots/tabby-sitting-content.png`

Attach: the approved tabby image. Single-cat version of the success pose.

```text
Create an image of a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression, sitting upright facing the viewer, tail curled around the front paws, eyes closed in two small content upward arcs. Use the attached mascot image as the exact reference for this cat. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 7. `mascots/calico-sitting-content.png`

Attach: the approved calico image. Single-cat version of the success pose.

```text
Create an image of a small original calico cat character with a very round head and upright triangular ears, mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering the ear and eye on the left side of the image, a ginger orange patch (#C8813F) covering the ear on the right side of the image, a wide white blaze down the middle of the face, white muzzle, chest and paws, two large black patches and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose, round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E) bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression, sitting upright facing the viewer, tail curled around the front paws, eyes closed in two small content upward arcs. Use the attached mascot image as the exact reference for this cat. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

## C. App icon and splash

### 8. `icon.png`

Attach: both approved mascot images. **Opaque** — no transparency.

```text
Create an app icon image: two cat heads close together, cheek to cheek, facing the viewer, heads only with their bow ties just visible at the bottom, large in the frame and centered. On the left: a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression. On the right: a small original calico cat character with a very round head and upright triangular ears, mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering the ear and eye on the left side of the image, a ginger orange patch (#C8813F) covering the ear on the right side of the image, a wide white blaze down the middle of the face, white muzzle, chest and paws, two large black patches and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose, round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E) bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression. Both have their eyes open. Bold simple shapes that still read at 48 pixels. Use the two attached mascot images as the exact reference for each cat; keep their markings separate and do not blend them. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image with a full-bleed solid pale sage green (#E4ECCB) background filling the whole square edge to edge, no transparency, no rounded corners, no icon frame.
```

### 9. `icon.png (fallback, one cat)`

Only if the two-head icon turns to mush at 48 × 48. Attach: the approved tabby image.

```text
Create an app icon image of a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression, head and shoulders only, facing the viewer, large in the frame and centered, bow tie visible at the bottom, eyes open. Bold simple shapes that still read at 48 pixels. Use the attached mascot image as the exact reference for this cat. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image with a full-bleed solid pale sage green (#E4ECCB) background filling the whole square edge to edge, no transparency, no rounded corners, no icon frame.
```

### 10. `splash.png`

Attach: both approved mascot images (or the approved `both-sitting` image).

```text
Create an image of two cats sitting side by side facing the viewer, leaning gently against each other. On the left: a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression. On the right: a small original calico cat character with a very round head and upright triangular ears, mostly white coat (#FBF6EA) with a few large simple patches: a black patch (#25221F) covering the ear and eye on the left side of the image, a ginger orange patch (#C8813F) covering the ear on the right side of the image, a wide white blaze down the middle of the face, white muzzle, chest and paws, two large black patches and one ginger patch on the back, a tail ringed in ginger and grey-brown; small pink nose, round amber-green eyes with small dark pupils, short white whiskers, a small teal (#3A7B7E) bow tie at the neck, simple chunky body, no mouth detail, gentle and sleepy expression. Both have their eyes closed and content, tails curled around their front paws. Two small sage green leaf sprigs rise symmetrically behind them. Compact composition, slightly wider than tall. Use the two attached mascot images as the exact reference for each cat; keep their markings separate and do not blend them. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Landscape 3:2 image, transparent background, the group centered with a generous empty margin on all sides.
```

## D. Launcher shortcut icons

Bolder and simpler than the chore icons: they are tiny and masked by the launcher.

### 11. `shortcuts/scan.png`

```text
Create an icon image of a chunky rounded-square sticker with a simple abstract pattern of nine large square blocks suggesting a scan code, not a real or scannable code, painted in deep forest green (#3F5426) on cream, with one corner of the sticker peeling up slightly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered and filling only the central 60% of the frame.
```

### 12. `shortcuts/chore-1.png`

```text
Create an icon image of a single bold check mark painted in cream (#F7F1DF) on a solid sage green (#6E8740) circle. Nothing else. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the circle centered and filling only the central 60% of the frame.
```

### 13. `shortcuts/chore-2.png`

```text
Create an icon image of a single bold check mark painted in cream (#F7F1DF) on a solid muted teal (#3A7B7E) circle. Nothing else. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the circle centered and filling only the central 60% of the frame.
```

### 14. `shortcuts/chore-3.png`

```text
Create an icon image of a single bold check mark painted in cream (#F7F1DF) on a solid marigold yellow-orange (#E39A3B) circle. Nothing else. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the circle centered and filling only the central 60% of the frame.
```

## E. Chore icons (36)

Attach two or three approved icons at the start of every new chat. Generate the first three
(`dishes`, `broom`, `watering-can`) with nothing attached, approve them, and use those.

### Catalog icons

### 15. `chore-icons/dishes.png`

```text
Create an icon image of a short stack of three round plates with a bowl on top and one soap bubble, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 16. `chore-icons/cooking-pot.png`

```text
Create an icon image of a round lidded cooking pot with two side handles and a small curl of steam, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 17. `chore-icons/fridge.png`

```text
Create an icon image of a two-door upright refrigerator with rounded corners and simple bar handles, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 18. `chore-icons/table.png`

```text
Create an icon image of a small round wooden dining table with a folded cloth lying on top, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 19. `chore-icons/trash.png`

```text
Create an icon image of a lidded kitchen waste bin with a tied bag edge showing under the lid, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 20. `chore-icons/washing-machine.png`

```text
Create an icon image of a front-loading washing machine with a round porthole door and one dial, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 21. `chore-icons/hanger.png`

```text
Create an icon image of a wooden clothes hanger with a simple shirt hanging from it, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 22. `chore-icons/iron.png`

```text
Create an icon image of a classic clothes iron seen from the side with a rounded handle, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 23. `chore-icons/broom.png`

```text
Create an icon image of a straw broom with a wooden handle, bristles fanned out, leaning diagonally, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 24. `chore-icons/vacuum.png`

```text
Create an icon image of an upright vacuum cleaner with a rounded body and a tall handle, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 25. `chore-icons/mop.png`

```text
Create an icon image of a string mop standing in a round bucket, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 26. `chore-icons/duster.png`

```text
Create an icon image of a feather duster with a short wooden handle and a fluffy rounded head, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 27. `chore-icons/window.png`

```text
Create an icon image of a four-pane cottage window with a wooden frame and one small shine mark on the glass, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 28. `chore-icons/bed.png`

```text
Create an icon image of a simple bed seen from the front corner with a plump pillow and a folded-back blanket, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 29. `chore-icons/toilet.png`

```text
Create an icon image of a toilet seen from a front three-quarter angle, lid closed, rounded shapes, painted in cream with muted teal shadow tones, three-quarter front view, a single object filling about 70% of the frame. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 30. `chore-icons/shower.png`

```text
Create an icon image of a round shower head on a curved pipe with five chunky water drops falling, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 31. `chore-icons/watering-can.png`

```text
Create an icon image of a rounded metal watering can with a long spout and a rose head, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 32. `chore-icons/recycling.png`

```text
Create an icon image of an open crate holding a glass bottle, a tin can and a folded paper, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 33. `chore-icons/lawn.png`

```text
Create an icon image of a simple push lawn mower on a small tuft of grass, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 34. `chore-icons/pet-bowl.png`

```text
Create an icon image of a round pet food bowl filled with kibble, with a small bone shape painted on the side, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 35. `chore-icons/dog-walk.png`

```text
Create an icon image of a coiled dog leash with a clip, lying next to a small round collar, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 36. `chore-icons/litter-box.png`

```text
Create an icon image of a rectangular cat litter tray with sand and a small scoop resting on the rim, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 37. `chore-icons/groceries.png`

```text
Create an icon image of a paper grocery bag with a baguette, leafy greens and a carrot sticking out, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 38. `chore-icons/mailbox.png`

```text
Create an icon image of a rounded-top post mailbox on a short post with its small flag raised, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### Generic icons

### 39. `chore-icons/sparkle.png`

```text
Create an icon image of one large four-point sparkle with two tiny sparkles beside it, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 40. `chore-icons/leaf.png`

```text
Create an icon image of a single broad leaf with a simple centre vein on a short stem, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 41. `chore-icons/heart.png`

```text
Create an icon image of a plump rounded heart, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 42. `chore-icons/star.png`

```text
Create an icon image of a chunky five-point star with softly rounded tips, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 43. `chore-icons/box.png`

```text
Create an icon image of a closed cardboard box with a strip of tape across the top, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 44. `chore-icons/car.png`

```text
Create an icon image of a small rounded compact car seen from the side, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 45. `chore-icons/baby.png`

```text
Create an icon image of a baby bottle with a rounded teat next to a small rattle, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 46. `chore-icons/book.png`

```text
Create an icon image of a closed hardcover book with a ribbon bookmark hanging out, three-quarter front view, a single object filling about 70% of the frame. The object is mainly warm terracotta, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 47. `chore-icons/wrench.png`

```text
Create an icon image of a chunky open-ended wrench lying diagonally, three-quarter front view, a single object filling about 70% of the frame. The object is mainly muted teal, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 48. `chore-icons/lightbulb.png`

```text
Create an icon image of a round lightbulb with a simple glowing filament and a threaded base, three-quarter front view, a single object filling about 70% of the frame. The object is mainly marigold yellow-orange, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 49. `chore-icons/bottle.png`

```text
Create an icon image of a stoppered apothecary glass bottle, half full, with a blank cream label, three-quarter front view, a single object filling about 70% of the frame. The object is mainly sage green, with cream and dark green-black ink as secondary tones. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 50. `chore-icons/cat.png`

Attach: the approved tabby image.

```text
Create an icon image of a small original brown tabby cat character with a very round head and large upright triangular ears with pale pink-cream inner ear, warm grey-brown coat (#8A7A62) with a few bold simple dark brown-black stripes (#2C2620): three short vertical stripes on the forehead, one dark line running back from the outer corner of each eye, three broad stripes on each side of the body, dark rings on the legs and tail; white chin and small white muzzle, warm tan chest, large round pale green eyes (#B9C77A) with a thin dark rim and small dark pupils, small brick-pink nose, long white whiskers, a small terracotta (#D2573A) bow tie at the neck, simple chunky body, no mouth detail, alert and curious expression, head only, facing the viewer, eyes open, filling about 70% of the frame. Use the attached mascot image as the exact reference for this cat. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Square 1:1 image, transparent background, the subject centered with a generous empty margin on all sides.
```

## F. Optional botanicals

Only if the hand-written SVG sprigs are being replaced.

### 51. `botanicals/sprig.png`

```text
Create an image of a single slender herb sprig with seven small rounded leaves on a gently curved stem, painted in sage green with one darker forest green shadow tone. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Portrait 2:3 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 52. `botanicals/eucalyptus.png`

```text
Create an image of a single eucalyptus stem with round leaves, painted in sage green with one darker forest green shadow tone. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Portrait 2:3 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 53. `botanicals/lavender.png`

```text
Create an image of a single lavender stem with a small purple-grey flower head, painted in sage green with one darker forest green shadow tone. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Portrait 2:3 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 54. `botanicals/fern.png`

```text
Create an image of a single fern frond, painted in sage green with one darker forest green shadow tone. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Portrait 2:3 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 55. `botanicals/olive.png`

```text
Create an image of a single olive branch with two olives, painted in sage green with one darker forest green shadow tone. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Portrait 2:3 image, transparent background, the subject centered with a generous empty margin on all sides.
```

### 56. `botanicals/chamomile.png`

```text
Create an image of a single chamomile stem with one flower, painted in sage green with one darker forest green shadow tone. If a reference image is attached, match its painting style, brush texture, level of detail and proportions exactly. Style: hand-painted gouache illustration with soft visible brush texture and slightly uneven hand-drawn edges, no outlines or only a faint darker-tone contour, flat soft lighting with one gentle highlight and one soft shadow tone, matte finish, cozy cottage apothecary mood, warm and calm. Limited palette: sage green (#6E8740, #9DB562), deep forest green (#3F5426), muted teal (#3A7B7E), warm terracotta (#D2573A), marigold yellow-orange (#E39A3B), cream (#F7F1DF) and dark green-black ink (#2C3527). Simple rounded chunky shapes that stay readable at very small size. Do not include any text, letters, numbers, watermark, signature, logo, frame or border. Not a photo, not a 3D render, not glossy, not pixel art, no ground shadow, no extra objects. Portrait 2:3 image, transparent background, the subject centered with a generous empty margin on all sides.
```

## G. Notification icon (prefer not to generate)

Best made by tracing a cat head from `src/ui/illustrations/cat.tsx` and exporting it pure white on
transparent. If generating anyway, this prompt deliberately drops the painted style. Afterwards
turn black into transparency and check every stroke is at least 6 px thick at 96 × 96.

### 57. `notification-icon.png`

```text
Create a minimal flat icon: a solid pure white silhouette of a round cat head with two short triangular ears and two small round eye holes cut out, no other detail. Thick bold shapes, no thin strokes, no gradients, no texture, no shading, no text. Centered on a plain solid pure black background. Square 1:1 image.
```

## Not generated

- **`adaptive-icon.png`** — cut the cats out of the approved `icon.png` and place them inside the
  central 66 % of a transparent 1024 × 1024 canvas. The `#E4ECCB` background is already in
  `app.config.ts`.
- **`favicon.png`** — downscale `icon.png` to 48 × 48; crop tighter to the faces first if needed.
- **`widget-preview/quick-log.png`** — screenshot the real widget at 2 × 2 cells, or composite a
  rounded 2 × 2 grid of tinted tiles (`#E4ECCB`, `#D6E8E4`, `#FCF8EC`, `#E4ECCB`) holding the
  finished `dishes`, `broom`, `watering-can` and `pet-bowl` icons. A generator would invent text.
