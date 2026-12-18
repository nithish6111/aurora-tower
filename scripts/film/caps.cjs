// Renders caption cards to 1920x1080 transparent PNGs. arg: JSON [[file, title, sub, big], ...]
const sharp = require('sharp');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
(async () => {
  for (const [file, title, sub, big] of JSON.parse(process.argv[2])) {
    const ty = big ? 520 : 890, sy = big ? 610 : 950, ts = big ? 132 : 82;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${big ? 0 : 0.55}"/></linearGradient>
        <filter id="s"><feDropShadow dx="0" dy="3" stdDeviation="6" flood-opacity="0.55"/></filter>
      </defs>
      <rect x="0" y="${big ? 0 : 700}" width="1920" height="${big ? 0 : 380}" fill="url(#g)"/>
      <text x="960" y="${ty}" text-anchor="middle" font-family="Didot" font-size="${ts}" fill="#fff" filter="url(#s)" ${big ? 'letter-spacing="14"' : ''}>${esc(title)}</text>
      ${sub ? `<text x="960" y="${sy}" text-anchor="middle" font-family="Avenir Next" font-weight="500" font-size="${big ? 32 : 28}" letter-spacing="9" fill="#E9D7B5" filter="url(#s)">${esc(sub)}</text>` : ''}
      ${big ? '<rect x="900" y="560" width="120" height="1.5" fill="#E9D7B5" opacity="0.8"/>' : ''}
    </svg>`;
    await sharp(Buffer.from(svg)).png().toFile(file);
  }
})();
