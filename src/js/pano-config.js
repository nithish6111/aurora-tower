// pano.json (doors, start yaw) and the build's list of panoramas that exist. Small, so the viewer can ask
// whether a room is 360 before loading three.js (pano.js is loaded on first use).
const base = import.meta.env.BASE_URL;
let config = null;

/** pano.json (doors, start yaw) and the build's list of panoramas that exist. Loaded once. */
export async function loadPanos() {
  if (config) return config;
  const get = async (f) => { try { const r = await fetch(`${base}pano/${f}`, { cache: 'no-cache' }); return r.ok ? r.json() : {}; } catch { return {}; } };
  const [json, built] = await Promise.all([get('pano.json'), get('manifest.json')]);
  config = { rooms: {}, built };
  for (const r of json.rooms || []) config.rooms[r.id] = r;
  return config;
}
/** True when room id has a built panorama. */
export const hasPano = (id) => Boolean(id && config?.rooms[id] && config.built?.[config.rooms[id].image || id]);

export const panoConfig = () => config;
