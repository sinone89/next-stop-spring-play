import { playWarm } from './fxboom.js';
import { sharePictures, bakeLarge } from './fxsheet.js?v=0.10y';

self.document = { createElement: () => new OffscreenCanvas(1, 1) };

sharePictures((key, p) => {
  const img = (p.img || p).transferToImageBitmap();
  self.postMessage({ key, img, ox: p.ox, oy: p.oy }, [img]);
});

self.onmessage = (e) => {
  for (const job of playWarm(e.data)) job();
  bakeLarge();
  self.postMessage(null);
};
