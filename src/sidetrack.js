export const SIDE = { on: false, dy: 66, full: 66 };
export const setSideTrack = (on, k) => { SIDE.on = !!on; SIDE.dy = SIDE.full * (k == null ? 1 : k); };
