import { legal, dist, depth, limit, rating, revised, overhaul, activePlayers, isKeeper, actingTeam, spendMove, shotPreview } from "./engine.mjs?v=042";
import { makePlan, makeGroupPlan, groupIds } from "./tactics.mjs?v=042";
export function choose(s) {
  if(s.pending){
    const options=activePlayers(s).filter(p=>p.t===actingTeam(s)).flatMap(p=>legal(s,p.id));
    if(s.pending.kind==="keeper")return options.sort((a,b)=>rating(s.ps[b.id],6)-rating(s.ps[a.id],6)||rating(s.ps[b.id],1)-rating(s.ps[a.id],1)||a.id-b.id)[0];
    return options.sort((a,b)=>b.chance-a.chance||rating(s.ps[b.id],2)-rating(s.ps[a.id],2)||a.id-b.id)[0];
  }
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
      const candidates=[instruction,"wide","support","behind","hold"].filter((v,i,a)=>a.indexOf(v)===i).map(command=>makePlan(s,command));
      if(overhaul(s)) candidates.push(makeGroupPlan(s,groupIds(s,"attack"),t?-1:1,0,2),makeGroupPlan(s,groupIds(s,"midfield"),t?-1:1,0,1));
      for(const candidate of candidates){
        const temp={...s,ps:s.ps.map(p=>({...p}))};
        for(const move of candidate.moves)spendMove(temp,temp.ps[move.id],move);
        const options=legal(temp,b.id);
        const merits=options.filter(a=>["Pass","Loft","Dribble","Shoot","Cross"].includes(a.kind)).map(a=>{
          const odds=a.chance/100, gain=depth(a,t)-depth(b,t);
          return ["Shoot","Cross"].includes(a.kind)?odds*(overhaul(s)?65:50) : odds* (10+Math.max(0,gain)*5+(depth(a,t)>=10&&s.cp>=a.cost+2?10:0))-10*(1-odds);
        }).sort((a,b)=>b-a);
        const score=(merits[0]??0)+.3*(merits[1]??0)-.08*candidate.moves.length;
        if(score>value){value=score;plan=candidate;}
      }
    }
    if(plan.moves.length) return plan;
  }
  const foes = activePlayers(s).filter((q) => q.t !== t);
  const pressure = (p) => foes.filter((o) => dist(o, p) === 1).length;
  const noise = { Easy: 12, Standard: 4, Expert: 1 }[s.mode] ?? 4;
  const safeOutlet=revised(s)&&attack&&legal(s,b.id).some(a=>["Pass","Loft","Dribble"].includes(a.kind)&&a.chance>=75&&depth(a,t)>=depth(b,t)-1);
  let best = null,
    value = -Infinity;
  for (const p of activePlayers(s))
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
        const rivals=activePlayers(s).filter(o=>o.t!==t), allies=activePlayers(s).filter(o=>o.t===t&&o.id!==p.id);
        const gap=Math.min(...rivals.map(o=>dist(o,a)))-Math.min(...allies.map(o=>dist(o,a)));
        v=3+pressure(b)*4+progress*.7+gap*2;
      } else if (k === "Shoot" || k==="Cross") v = (s.cp >= 3 && !p.used ? 0 : 13) + odds * 80 + (overhaul(s)&&k==="Cross"?3:0);
      else if (["Tackle","Slide tackle"].includes(k)) {
        v=25+odds*32;
        if(overhaul(s))v-=a.preview.foul*.35+a.preview.penalty*.75+a.preview.booking*(p.yellows?1.1:.25)+(k==="Slide tackle"?5:0);
      } else if(overhaul(s)&&!attack&&isKeeper(s,p)&&["Move","Sprint"].includes(k)&&s.ball!=null&&depth(b,b.t)>=10){
        const before=Math.max(...[3,4,5].map(y=>shotPreview(s,b,y).chance));
        const temp={...s,ps:s.ps.map(o=>o.id===p.id?{...o,x:a.x,y:a.y}:o)};
        const after=Math.max(...[3,4,5].map(y=>shotPreview(temp,b,y).chance));
        v=(before-after)*1.4-a.cost*4;
      }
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
  return overhaul(s)&&value<=-3?null:best;
}
