import { playWarm } from './fxboom.js';
import { sharePictures } from './fxsheet.js?v=0.12a';
import { bakeAll } from './fxfall.js?v=0.12a';
import { fireWarm } from './fxfire.js?v=0.12a';

self.document = { createElement: () => new OffscreenCanvas(1, 1) };

sharePictures((key, p) => {
  const img = (p.img || p).transferToImageBitmap();
  self.postMessage({ key, img, ox: p.ox, oy: p.oy }, [img]);
});

async function glider() {
  const at = (file) => fetch(new URL('../assets/enemies/' + file, import.meta.url));
  const meta = await (await at('glider_act.json')).json();
  const img = await createImageBitmap(await (await at('glider_act.png')).blob());
  bakeAll({ img: img, cw: meta.cell[0], ch: meta.cell[1], ax: meta.anchor[0], ay: meta.anchor[1] }, (name, p) => {
    const bitmap = p.c.transferToImageBitmap();
    self.postMessage({ fall: name, img: bitmap, ox: p.ox, oy: p.oy, embers: p.embers }, [bitmap]);
  });
}

self.onmessage = async (e) => {
  for (const job of playWarm()) job();
  for (const job of fireWarm()) job();
  try { await glider(); } catch (err) { /* the game makes the pictures itself when it needs them */ }
  self.postMessage(null);
};
