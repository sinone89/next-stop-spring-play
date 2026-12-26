export function seqLen(seq) { return seq.reduce(function (a, s) { return a + s[1]; }, 0); }
export function hitAt(seq, hitFrame) {
  let t = 0;
  for (const s of seq) { if (s[0] === hitFrame) return t; t += s[1]; }
  return 0;
}
export function stepAt(seq, t) {
  let u = 0;
  for (const s of seq) { u += s[1]; if (t < u - 1e-9) return s; }
  return seq[seq.length - 1];
}
export function attackStep(seq, hitFrame, left, since) {
  const h = hitAt(seq, hitFrame), tail = seqLen(seq) - h;
  const windup = left != null && left <= h, follow = since != null && since < tail - 1e-9;
  if (windup && (!follow || left < since)) return stepAt(seq, h - left);
  return follow ? stepAt(seq, h + since) : null;
}
export function attackPose(time, e, def, meta) {
  const seq = meta.attack_seq, hit = meta.hit_frame;
  if (!seq) return null;
  if (e.hooked) return seq.find(function (s) { return s[0] === hit; }) || null;   // hooktruck: holds the hooked pose
  if (e.type === 'swift') {   // one peck: wind up while swooping, follow through while leaving
    if (e.mode === 'swoop') return attackStep(seq, hit, e.peckIn != null ? e.peckIn : null, null);
    return e.mode === 'leave' && e.peckAt != null ? attackStep(seq, hit, null, time - e.peckAt) : null;
  }
  if (e.kind === 'air' && !def.glide) {   // hovering drone: the dip is timed to the bomb leaving it
    if (e.mode !== 'hover' || !def.bombEvery) return null;
    return attackStep(seq, hit, e.bombsLeft > 0 ? e.bombT : null, e.bombsLeft < def.bombs ? def.bombEvery - e.bombT : null);
  }
  if (def.door && e.mode !== 'attack') return e.doorOpenT > 0 ? [1, 0, 0] : null;   // gate: stopped with its door open
  if (e.mode !== 'attack') return null;
  return attackStep(seq, hit, Math.max(0, e.atkT), def.hitInterval - e.atkT) || seq[seq.length - 1];   // between hits: the recover pose
}
