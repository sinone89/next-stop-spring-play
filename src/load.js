export const RETRY = [300, 1000];

function rest(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function picOnce(url) {
  return new Promise(function (res) {
    const im = new Image();
    im.onload = function () { res(im); };
    im.onerror = function () { res(null); };
    im.src = url;
  });
}

export async function loadPic(url) {
  let im = await picOnce(url);
  for (let i = 0; !im && i < RETRY.length; i++) { await rest(RETRY[i]); im = await picOnce(url); }
  return im;
}

export async function loadData(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      if (r.status >= 400 && r.status < 500) return null;
    } catch (e) { /* a lost line or half a file: ask again */ }
    if (i >= RETRY.length) return null;
    await rest(RETRY[i]);
  }
}
