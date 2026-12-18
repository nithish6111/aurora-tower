# The Aurora · tower demo

A scroll film for The Aurora, a boutique hotel in New York. The whole site is one pinned stage and one camera:
tower at dusk → push in to the facade → into a window → the room's cutaway model → step into the rooms → lobby → Hearth → reserve.
Vite + vanilla JS, GSAP ScrollTrigger + Lenis, three.js for the 360 rooms (loaded on first use). Demo only: no backend, no payments.

## Run
```
npm install
npm run build    # builds images and panoramas (only changed ones), re-encodes clips, then dist/
npm run preview  # http://localhost:5290
scripts/shots.sh desk && scripts/shots.sh mob   # ~23 screenshots each (desktop 2x, mobile 3x) into shots/ (needs the preview)
```

## The film (one scroll, one stage)
1. **Hero**: tower at blue hour, 27 floors. Hover a floor (tap on mobile; keyboard: Tab, then ↑/↓ walks the floors) and that floor
   lights up along its own slab lines, with a short leader to a glass label; clicking flies to that room. Each floor is a
   polygon traced on the 1600x900 tower image (`src/js/shapes.js`), drawn in an SVG inside the image's own box, so it stays
   on the building at every size, through the Ken Burns drift and the push-in.
2. **Push-in** (scroll-driven, stills only): the camera pushes in on the tower (floors stay live), then the facade still
   arrives from deeper in with its own drift (parallax). The facade keeps moving under a small caption. Clip A is no longer used.
3. **Clip B** (scrubbed): into a window. On its last frame the live cutaway takes over at the same framing, then settles.
4. **Cutaway**: a large lit model with warm light under it, a floor shadow, a slow float and a slight tilt toward the pointer.
   A glass card overlaps it: City Room / House Suite, facts, price, views, Step inside, Reserve.
5. **Rooms**: a hotspot (or a view in the card) pushes the camera into that spot of the model and the room settles out of the
   blur as a **360 view**: drag (mouse, touch, gentle inertia), wheel to zoom a little, arrow keys pan, slow idle pan. Glowing
   door rings walk to the next room: a push toward the door, a crossfade, and you arrive facing the door you came through.
   The tab bar switches rooms the same way. A room without a built panorama shows its flat photo with a slow pan. Clip C is
   no longer used.
6. **Lobby** and **Hearth**: full-frame beats; each racks into focus as the model lifts away.
7. **Reserve**: the last frame stays behind, dimmed and soft; a glass sheet rises over it (rooms, guests, summary | calendar).
A chapter rail on the right (desktop) shows where you are and jumps to any chapter; it hides over the card and the sheet.

## Swapping art
- `scripts/assets.mjs` fills each image slot from the first source that exists: a file in `images/new/` whose name holds the
  slot's words (`city`+`bed`, `city`+`bath`, `suite`+`bed`, `suite`+`living`, `suite`+`bath`, `lobby`, `dining`), then the cleaned
  `images/*.png`, then the older brand photos. It writes `public/img/manifest.json`; the page reads it, and a beat whose slot is
  empty (no dining art, say) is left out of the film. Only changed sources are re-encoded.
- Clips: drop `images/clips/clip-{a,b,c}.mp4`; `scripts/clips.mjs` re-encodes them all-keyframe (instant seeking), 1920 px desktop.
- If new clip B ends on a different framing, adjust `clipFrame()` in `src/js/suite.js` (model centre and zoom in the clip's last frame).

## 360 rooms
- Panoramas: `images/pano/<room-id>.png` (city-bedroom, city-bath, suite-living, suite-bedroom, suite-bath), equirectangular,
  full 360 wide; any height (21:9 covers about 154 degrees vertically; the sphere band and the pitch clamp follow the ratio).
  `scripts/pano.mjs` (part of the build, or `npm run pano`) writes `public/pano/<id>.webp` (desktop, up to 4096 wide),
  `<id>-m.webp` (mobile, 2048) and `public/pano/manifest.json`.
- Doors and start yaw: `public/pano/pano.json`. Yaw is degrees right of the image centre (-180..180), pitch degrees up.
  Open the site with `?pano-debug` to see yaw/pitch under the cursor in a 360 room (click logs it to the console).

## Files
`src/js/stage.js` the film timeline and chapter rail · `suite.js` cutaway, card and the camera push · `viewer.js` room views ·
`reserve.js` booking sheet · `floors.js` hero floor polygons and label · `shapes.js` traced floor outlines · `pano.js` the 360 room (three.js) ·
`pano-config.js` pano.json + manifest · `data.js` all content, hotspots, beats · `media.js` image manifest.
Reduced motion: no Lenis, clips, scaling, blur, tilt or float, no idle pan, inertia or door push in 360 rooms; scenes crossfade. Keyboard: floors (↑/↓ between floors), hotspots, door rings, chapters, tabs and
calendar days are buttons; room views are a modal dialog with a focus trap; arrows pan a 360 room (on the tabs, ← → switch rooms) and move between calendar days.
