// Content for The Aurora demo. Image coordinates are pixels in the 1600x900 source images.
// A view's image is a list of slots, best first: new art takes over by file name (see scripts/assets.mjs).
// A view's pano is its 360 room in public/pano/pano.json; until that panorama is built the flat image is shown.

export const ROOMS = {
  city: {
    id: 'city',
    name: 'City Room',
    kicker: 'Floors 2–20 · Avenue view',
    size: 340,
    guests: 2,
    bed: 'King',
    from: 495,
    image: 'cut-city',
    floor: 12,
    // Where the model sits in its still (centre, as a fraction of the frame) and how wide it is.
    model: { x: 0.53, y: 0.49, w: 0.67 },
    desc: 'A quiet room above the avenue: a king bed in ivory linen, a writing desk at the glass and a marble bath with a walk-in rain shower.',
    features: ['Floor-to-ceiling window wall', 'Marble bath, walk-in shower', 'Writing desk and lounge chair', 'Pantry, records and a turndown note'],
    hotspots: [
      { view: 'bed', label: 'Bedroom', x: 985, y: 410 },
      { view: 'bath', label: 'Bath', x: 735, y: 215 },
    ],
    views: [
      { id: 'bed', label: 'Bedroom', pano: 'city-bedroom', upto: 13, image: ['room-city'], alt: 'City Room at dusk: a king bed in ivory linen, a writing desk and a window wall over Manhattan' },
      { id: 'bed', label: 'Bedroom', pano: 'city-bedroom-high', stands: 'city-bedroom', from: 14, image: ['room-city'], alt: 'City Room at dusk: a king bed in ivory linen, a writing desk and glass doors open to a balcony over Manhattan' },
      { id: 'bath', label: 'Bath', pano: 'city-bath', upto: 13, image: ['bath-city', 'bath'], alt: 'City Room bath: white Carrara marble, a glass rain shower, an oak vanity and a lit mirror' },
      { id: 'bath', label: 'Bath', pano: 'city-bath-high', stands: 'city-bath', from: 14, image: ['bath-city-high', 'bath-city'], alt: 'High-floor City Room bath: a freestanding soaking tub at a skyline window, a fluted oak double vanity with travertine basins, and a sand limestone walk-in shower' },
      // Only the high City Rooms (floors 14-20) have a balcony.
      { id: 'terrace', label: 'Terrace', pano: 'city-terrace', from: 14, image: ['terrace-city', 'room-city'], alt: 'The City Room balcony at blue hour: a glass rail, two lounge chairs and the avenue far below' },
    ],
  },
  suite: {
    id: 'suite',
    name: 'House Suite',
    kicker: 'Floors 21–25 · River view',
    size: 820,
    guests: 4,
    bed: 'King + sofa',
    from: 1150,
    image: 'cut-suite',
    floor: 24,
    model: { x: 0.5, y: 0.55, w: 0.71 },
    desc: 'A home above the river: a curved sofa and dining for four, a separate bedroom with a walk-in wardrobe and a marble spa bath with a soaking tub under the skyline.',
    features: ['Living room, dining for four', 'Glass wall to a private terrace', 'Walk-in wardrobe', 'Marble spa bath, soaking tub'],
    hotspots: [
      { view: 'living', label: 'Living', x: 590, y: 395 },
      { view: 'bed', label: 'Bedroom', x: 985, y: 590 },
      { view: 'bath', label: 'Bath', x: 1150, y: 420 },
    ],
    views: [
      { id: 'living', label: 'Living & Dining', pano: 'suite-living', image: ['living'], alt: 'Suite living room at dusk: a curved cream sofa and a double-height glass wall open to the terrace and the river' },
      { id: 'bed', label: 'Bedroom', pano: 'suite-bedroom', image: ['suite-bed'], alt: 'Suite bedroom at dusk with a terrace door open to the river and the skyline' },
      { id: 'bath', label: 'Bath', pano: 'suite-bath', image: ['bath'], alt: 'Calacatta Viola marble bath with a sculpted soaking tub under the skyline window, a fluted-glass rain shower and backlit brass mirrors' },
      { id: 'terrace', label: 'Terrace', pano: 'suite-terrace', image: ['terrace-suite', 'living'], alt: 'The suite terrace at blue hour: a fire table, loungers, dining under a bronze pergola and the river skyline' },
    ],
  },
};

// Public floors that open as 360 views too (floor 1 on the tower). Not bookable: Reserve goes to the current room.
export const PLACES = {
  lobby: {
    id: 'lobby',
    place: true,
    name: 'Lobby & Hearth',
    floor: 1,
    back: 'Back to the tower',
    views: [
      { id: 'hall', label: 'Lobby', pano: 'lobby-hall', image: ['lobby'], alt: 'The lobby at blue hour: travertine, arched windows on the avenue and an oak and bronze desk' },
      { id: 'hearth', label: 'Hearth', pano: 'lobby-hearth', image: ['dining', 'lobby'], alt: 'Hearth, the all-day restaurant: a marble bar under brass pendants and a lit stone fireplace' },
    ],
  },
  roof: {
    id: 'roof',
    place: true,
    name: 'The Roof',
    floor: 27,
    back: 'Back to the tower',
    views: [
      { id: 'bar', label: 'Bar', pano: 'roof-bar', image: ['lobby'], alt: 'The roof bar at blue hour: a backlit onyx bar, walnut and bronze, glass walls on the skyline' },
      { id: 'terrace', label: 'Terrace', pano: 'roof-terrace', image: ['lobby'], alt: 'The open roof terrace: a long fire pit, teak sofas and the city all around' },
    ],
  },
  gym: {
    id: 'gym',
    place: true,
    name: 'Gym & Pool Terrace',
    floor: 26,
    back: 'Back to the tower',
    views: [
      { id: 'gym', label: 'Gym', pano: 'gym-studio', image: ['lobby'], alt: 'The 26th floor gym at night: walnut and bronze, black machines and a glass wall on the skyline' },
      { id: 'pool', label: 'Pool', pano: 'gym-pool', image: ['lobby'], alt: 'The terrace pool at night: a lit infinity edge, travertine deck and loungers above the city' },
    ],
  },
};

// The night corridor on each room floor (veranda.js). Fractions of the 3061x1312 stills.
// at: the door in the corridor still (hit: its clickable size there), zoom: how far the walk pushes in to reach it;
// shot: the door's straight-on photo, door: [x, y, w, h] of the door in it, plaque: where its number goes.
const cityDoor = (side, at, zoom, hit, n) => ({ side, at, zoom, hit, shot: `door-city-${n}`, door: [0.5, 0.55, 0.19, 0.7], plaque: [0.498, 0.416] });
export const CORRIDORS = {
  city: {
    image: 'corridor-city', ratio: 3061 / 1312,
    alt: 'The City Room corridor at night: walnut doors left and right, warm sconces and the skyline at the far end',
    doors: [
      cityDoor('left', [0.19, 0.59], 1.5, [0.11, 0.6], 1),
      cityDoor('right', [0.81, 0.59], 1.5, [0.11, 0.6], 2),
      cityDoor('left', [0.392, 0.535], 2.5, [0.035, 0.3], 3),
      cityDoor('right', [0.605, 0.535], 2.5, [0.035, 0.3], 4),
    ],
  },
  suite: {
    image: 'corridor-suite', ratio: 3061 / 1312,
    alt: 'The House Suite corridor at night: tall double doors facing each other under warm sconces',
    doors: [
      { side: 'left', at: [0.196, 0.58], zoom: 1.5, hit: [0.13, 0.65], shot: 'door-suite-1', door: [0.501, 0.587, 0.22, 0.69], plaque: [0.437, 0.409] },
      { side: 'right', at: [0.81, 0.58], zoom: 1.5, hit: [0.13, 0.65], shot: 'door-suite-2', door: [0.501, 0.545, 0.27, 0.79], plaque: [0.425, 0.393] },
    ],
  },
};

// Full-frame beats after the rooms. A beat whose image slot is empty is left out of the film.
export const BEATS = [
  {
    slot: 'dining', id: 'dining', chapter: 'Hearth',
    eyebrow: 'Hearth · Floor 1', title: 'Hearth,<br><em>all day.</em>',
    text: 'Coffee at seven, a long lunch at the window, a fire-lit supper once the river turns blue.',
    facts: [['Breakfast', '7 – 11 am'], ['Lunch', '12 – 3 pm'], ['Supper', '6 – 11 pm']],
  },
];

// Tower floors, bottom to top. Their outlines on the tower image are in shapes.js (traced on the real slab lines).
const city = (n) => (n >= 14
  ? { title: 'City Room · High', note: '340 sq ft · Balcony · River glimpse', tag: 'From $585', room: 'city' }
  : { title: 'City Room', note: '340 sq ft · Avenue view', tag: 'From $495', room: 'city' });

export const FLOORS = [{ n: 1, title: 'Lobby & Hearth', note: 'Restaurant · All day', tag: 'Dining', room: null, link: 'lobby' }];
for (let n = 2; n <= 20; n++) FLOORS.push({ n, ...city(n) });
for (let n = 21; n <= 25; n++) FLOORS.push({ n, title: 'House Suite', note: '820 sq ft · River view', tag: 'From $1,150', room: 'suite' });
FLOORS.push({ n: 26, title: 'Gym & Pool Terrace', note: 'Gym · Infinity pool', tag: 'Open 6 am – 10 pm', room: null, link: 'gym' });
FLOORS.push({ n: 27, title: 'The Roof', note: 'Bar and terrace', tag: 'Open 5 pm – 1 am', room: null, link: 'roof' });
