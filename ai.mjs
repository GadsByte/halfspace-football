import { legal, dist, depth, limit, rating, revised } from "./engine.mjs";
import { makePlan } from "./tactics.mjs";
export function choose(s) {
  const b = s.ps[s.ball] || s.loose,
    t = s.t,
    attack = b.t === t,
    off = limit(s);
  if(revised(s) && s.planTurn !== s.turn) {
    const instruction=attack?(depth(b,t)>=9?"support":depth(b,t)<=3?"support":"advance"):(depth(b,t)>7?"press":"compact");
    let plan=makePlan(s,instruction);
    if(attack){
      // Compare coordinated movement plans by the resulting carrier's safe outlets
      // and immediate threat. Use copies only; never preview by rolling the engine.
      let value=-Infinity;
      for(const command of [instruction,"wide","support","behind","hold"].filter((v,i,a)=>a.indexOf(v)===i)){
        const candidate=makePlan(s,command);
        const temp={...s,ps:s.ps.map(p=>({...p}))};
        for(const move of candidate.moves)Object.assign(temp.ps[move.id],{x:move.x,y:move.y,mp:false,e:temp.ps[move.id].e-2});
        const options=legal(temp,b.id);
        const merits=options.filter(a=>["Pass","Loft","Dribble","Shoot"].includes(a.kind)).map(a=>{
          const odds=a.chance/100, gain=depth(a,t)-depth(b,t);
          return a.kind==="Shoot"?odds*50 : odds* (10+Math.max(0,gain)*5+(depth(a,t)>=10&&s.cp>=a.cost+2?10:0))-10*(1-odds);
        }).sort((a,b)=>b-a);
        const score=(merits[0]??0)+.3*(merits[1]??0)-.08*candidate.moves.length;
        if(score>value){value=score;plan=candidate;}
      }
    }
    if(plan.moves.length) return plan;
  }
  const foes = s.ps.filter((q) => q.t !== t);
  const pressure = (p) => foes.filter((o) => dist(o, p) === 1).length;
  const noise = { Easy: 12, Standard: 4, Expert: 1 }[s.mode] ?? 4;
  const safeOutlet=revised(s)&&attack&&legal(s,b.id).some(a=>["Pass","Loft","Dribble"].includes(a.kind)&&a.chance>=75&&depth(a,t)>=depth(b,t)-1);
  let best = null,
    value = -Infinity;
  for (const p of s.ps)
    for (const a of legal(s, p.id)) {
      const k = a.kind,
        d = dist(b, a),
        progress = depth(a, t) - depth(b, t),
        odds = a.chance / 100;
      let v = 0;
      if (k === "Reposition") {
        // Group movement already handles routine repositioning. Individual adjustment is
        // valuable mainly to reach a supported challenge or create a new short outlet.
        if(!attack && s.ball!=null && d===1 && dist(p,b)>1 && p.used<2 && !p.tried && p.e>=6) v=27+rating(p,3)*2;
        else continue;
      } else if (k === "Clearance") {
        // Emergency release when trapped deep. Prefer safe restart options and avoid
        // delivering the loose ball directly to an opposing player.
        if(depth(b,t)>4 || pressure(b)===0 || safeOutlet) continue;
        const rivals=s.ps.filter(o=>o.t!==t), allies=s.ps.filter(o=>o.t===t&&o.id!==p.id);
        const gap=Math.min(...rivals.map(o=>dist(o,a)))-Math.min(...allies.map(o=>dist(o,a)));
        v=3+pressure(b)*4+progress*.7+gap*2;
      } else if (k === "Shoot") v = (s.cp >= 3 && !p.used ? 0 : 13) + odds * 80;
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
        if (k !== "Dribble" && s.ps[a.to]?.used >= 2) v -= 15;
        if(revised(s)){
          v+=odds*20-15*(1-odds);
          if(k==="Dribble" && progress>0 && pressure(a)===0) v+=5;
          if(k!=="Dribble"&&s.cp-a.cost>=2&&depth(a,t)>=10) {
            const receiver=s.ps[a.to]; v+=2*rating(receiver,2);
          }
        }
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
