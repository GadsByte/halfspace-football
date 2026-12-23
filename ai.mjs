import { legal, dist, depth, limit, rating } from "./engine.mjs";
export function choose(s) {
  const b = s.ps[s.ball] || s.loose,
    t = s.t,
    attack = b.t === t,
    off = limit(s);
  const foes = s.ps.filter((q) => q.t !== t);
  const pressure = (p) => foes.filter((o) => dist(o, p) === 1).length;
  const noise = { Easy: 12, Standard: 4, Expert: 1 }[s.mode] ?? 4;
  let best = null,
    value = -Infinity;
  for (const p of s.ps)
    for (const a of legal(s, p.id)) {
      const k = a.kind,
        d = dist(b, a),
        progress = depth(a, t) - depth(b, t),
        odds = a.chance / 100;
      let v = 0;
      if (k === "Shoot") v = (s.cp >= 3 && !p.used ? 0 : 13) + odds * 80;
      else if (k === "Tackle") v = 25 + odds * 32;
      else if (!attack) {
        v =
          (dist(p, b) - d) * 5 -
          d * 3 -
          a.cost +
          (d === 1 ? 14 + rating(p, 3) : 0);
        if (!d) v = 100;
      } else if (k === "Dribble" || k === "Pass" || k === "Loft") {
        v =
          12 +
          progress * 4 +
          odds * 18 -
          24 -
          pressure(a) * 3 -
          Math.abs(a.y - 4) -
          a.cost;
        if (depth(a, t) >= 10 && s.cp - a.cost >= 2) v += 10;
        if (k === "Dribble" && p.used && s.cp >= 3) v -= 10;
        if (k !== "Dribble" && s.ps[a.to].used >= 2) v -= 15;
        if (s.mode === "Expert")
          v += 10 * (odds - 0.8) + 2 * (pressure(b) - pressure(a));
      } else {
        v =
          depth(a, t) > off
            ? -20
            : depth(a, t) -
              depth(b, t) -
              pressure(a) * 2 -
              Math.abs(a.y - 4) -
              Math.abs(3 - d);
      }
      v +=
        noise *
        Math.sin((s.turn + 1) * 897 + p.id * 73 + a.x * 12 + a.y * 31 + s.cp);
      if (v > value) {
        best = a;
        value = v;
      }
    }
  return best;
}
