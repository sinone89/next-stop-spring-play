export function markDots(D, name, pic) { pic.dots = (D.ART.dense && D.ART.dense[name]) || 1; return pic; }
export function dotsOf(pic) { return (pic && pic.dots) || 1; }
export function cssPic(D, name) {
  const n = (D.ART.dense && D.ART.dense[name]) || 1, u = 'url(assets/' + name + '.png)';
  return n > 1 ? 'image-set(' + u + ' ' + n + 'x)' : u;
}
export function widthOf(pic) { return pic.width / dotsOf(pic); }
export function heightOf(pic) { return pic.height / dotsOf(pic); }
export function put(ctx, pic, x, y) {
  if (dotsOf(pic) === 1) ctx.drawImage(pic, x, y);
  else ctx.drawImage(pic, x, y, widthOf(pic), heightOf(pic));
}
export function putPart(ctx, pic, sx, sy, w, h, x, y) {
  const n = dotsOf(pic);
  ctx.drawImage(pic, sx * n, sy * n, w * n, h * n, x, y, w, h);
}
