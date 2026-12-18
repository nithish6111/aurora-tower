// Narration lines (keyed to recorder step names) -> WAV files via Gemini TTS.
// usage: GEMINI_API_KEY=... node scripts/film/voice.cjs <outDir>
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(process.argv[2]);
const MODEL = process.env.TTS_MODEL || 'gemini-3.8-flash-tts';
const VOICE = process.env.TTS_VOICE || 'Charon';

const LINES = {
  hero: 'Welcome to The Aurora. A boutique tower on the Manhattan skyline, made to be explored like a film.',
  tower: 'Every floor of the tower is live. Hover any level to see what lives there. City Rooms below, House Suites above, and the gym, pool and rooftop bar at the crown.',
  city: 'Choose floor seventeen, and you step out into the corridor. A quiet, night-lit walk past every door.',
  'city-bed': 'Open the door, and the room becomes a full three-sixty view. Scroll, and you turn slowly around the bedroom.',
  'city-bath': 'Walk through to the bath. On floors fourteen to twenty, the City Room bath has its own design: a freestanding tub at the window, fluted oak, and warm travertine.',
  'city-terrace': 'From floor fourteen up, the room opens onto its own terrace, with the city right below.',
  suite: 'Higher up are the House Suites. The same walk. Corridor, door, and a living room facing the river.',
  'suite-bath': 'The suite bath is a marble spa. Violet-veined stone, a deep soaking tub, and the skyline after dark.',
  'suite-terrace': 'And a private terrace, with lounge seating and a fire table above the water.',
  gym: 'Floor twenty-six is the wellness level. A walnut-lined gym,',
  pool: 'and an infinity pool that seems to pour straight into the skyline.',
  roof: 'At the very top, floor twenty-seven. The rooftop bar, with fire tables and the bridges in view.',
  lobby: 'Back at street level, the lobby is a three-sixty space of its own.',
  reception: 'At reception, the directory lists every floor. Hover one to see its rooms and details.',
  lift: 'Or call the lift. Pick a floor, and it rides up like a real lift, doors closing, floors counting up.',
  arrive: 'Step out, and you are on that floor.',
  rooms: 'Room plans show every layout in three D.',
  reserve: 'And when you are ready, reserving takes a moment. The Aurora. Come and stay.',
};

const wav = (pcm, rate = 24000) => {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, text] of Object.entries(LINES)) {
    const file = path.join(OUT, `${k}.wav`);
    if (fs.existsSync(file)) continue;
    const body = {
      contents: [{ parts: [{ text: `Say calmly and warmly: ${text}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
    };
    for (let a = 0; a < 4; a++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify(body),
      });
      const j = await r.json();
      const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (part) {
        const rate = +(/rate=(\d+)/.exec(part.inlineData.mimeType)?.[1] || 24000);
        fs.writeFileSync(file, wav(Buffer.from(part.inlineData.data, 'base64'), rate));
        console.log('ok', k);
        await new Promise((res) => setTimeout(res, 7000));
        break;
      }
      console.log('retry', k, r.status, JSON.stringify(j).slice(0, 160));
      await new Promise((res) => setTimeout(res, 20000 * (a + 1)));
    }
  }
})();
