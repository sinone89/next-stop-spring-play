self.document = { createElement: () => new OffscreenCanvas(1, 1) };
const mods = Promise.all([import('./hd3dart.js?v=0.8.6'), import('./hd3dwarm.js?v=0.8.6')]);

self.onmessage = async (e) => {
  const { key, fn, args } = e.data;
  const [ART, WM] = await mods;
  const made = (ART[fn] || WM[fn])(...args), moved = [];
  const bitmap = (c) => { const b = c.transferToImageBitmap(); moved.push(b); return b; };
  const out = made instanceof OffscreenCanvas ? bitmap(made)
    : Object.fromEntries(Object.entries(made).map(([name, v]) => [name, Array.isArray(v) ? v.map(bitmap) : bitmap(v)]));
  self.postMessage({ key, out }, moved);
};
