export const SIDE = { on: false, active: false, dy: 66, full: 66, from: -Infinity, to: Infinity, distance: 0 };
export function setSideTrack(on, range, board) {
  SIDE.active = !!on; SIDE.on = !!on && !board; SIDE.dy = SIDE.full;
  SIDE.from = range && range.from != null ? range.from : -Infinity;
  SIDE.to = range && range.to != null ? range.to : Infinity;
  SIDE.distance = range && range.distance || 0;
}
export function trackRange(track, distance, ending) {
  if (ending && track.end == null) track.end = distance;
  return { from: track.end == null ? -Infinity : distance - track.end - 90,
    to: distance - track.start - 90, distance };
}
