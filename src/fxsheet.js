
const pictures = new Map();

let share = null;
export function sharePictures(fn) { share = fn; }
export function takePicture(key, picture) { if (!pictures.has(key)) pictures.set(key, picture); }
function keep(key, picture) { pictures.set(key, picture); if (share) share(key, picture); return picture; }
export const baked = (key, make) => pictures.get(key) || keep(key, make());
