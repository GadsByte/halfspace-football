export const clubs = [
  "Westbridge Athletic",
  "Northern City",
  "Ironvale United",
  "Seabrook Rovers",
];
export const shapes = {
  "4-3-3": "04 21 23 25 27 42 34 46 61 64 67",
  "4-4-2": "04 21 23 25 27 41 43 45 47 63 65",
  "5-3-2": "04 30 22 24 26 38 42 44 46 63 65",
};
const profiles = [
  "3312233",
  "4314230",
  "2315340",
  "5423230",
  "3333450",
  "4532330",
  "3323450",
  "3441530",
  "3541230",
  "2351430",
];
const roles = [
  "Keeper",
  "Centre back",
  "Stopper",
  "Playmaker",
  "Box to box",
  "Creator",
  "Full back",
  "Winger",
  "Target man",
  "Poacher",
];
const squads = ["06116534787", "06121643289", "06216742798", "06116435797"];
const names =
  "Hart Vale Grant Quinn Shore Moss Bell Fox Dean Cole Webb Reed Park Hume Banks Stone Dale Ames Knox Lowe Nash Shaw Pope Lane Jones Brooks Hall Craig Egan Scott Wood Evans King Lake Page Reid Ford Hill Gould York Flynn Rose Gray Ward".split(
    " ",
  );
export const dist = (a, b) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const depth = (p, t) => (t ? 14 - p.x : p.x);
export const rating = (p, i) =>
  Math.max(1, (p.stats[i] ?? p.stats[3]) - (p.e < 30 ? 2 : p.e < 60 ? 1 : 0));
export const overhaul = s => s.ruleset === "overhaul";
export const revised = s => s.ruleset === "revised" || overhaul(s);
export const isActive = p => !!p && p.active !== false;
export const activePlayers = s => s.ps.filter(isActive);
export const keeperId = (s,t) => s.keepers?.[t] ?? t*11;
export const isKeeper = (s,p) => !!p && p.id===keeperId(s,p.t);
export const finished = s => s.turn>=48 || !!s.abandoned;
export const actingTeam = s => s.pending?.team ?? s.t;
export const moveCost = s => overhaul(s)?1:2;
export const mpAllowance = (s,p) => !isActive(p)||isKeeper(s,p)?0:overhaul(s)?(p.stats[5]>=4?3:2):1;
export const spendMove = (s,p,q) => Object.assign(p,{x:q.x,y:q.y,mp:overhaul(s)?p.mp-1:false,e:p.e-moveCost(s)});
const refreshMP = s => {
  if(revised(s)) for(const p of s.ps) p.mp=overhaul(s)?(p.t===s.t?mpAllowance(s,p):0):p.t===s.t&&p.id%11!==0;
};
const bump=(m,k,n=1)=>{m[k]=(m[k]??0)+n;};
const box=(p,t)=>depth(p,t)<=2&&p.y>=2&&p.y<=6;
export const sprintRange = (p) => rating(p, 4) < 2 ? 1 : rating(p, 4) >= 4 ? 3 : 2;
const near = (list, p, max = 2) =>
  Math.min(max, list.filter((q) => dist(q, p) === 1).length);
const clamp = (n, min = 15, max = 95) => Math.max(min, Math.min(max, n));
export function kickoff(s, t) {
  for (const p of activePlayers(s)) {
    let [x, y] = shapes[s.forms[p.t]]
      .split(" ")
      [isKeeper(s,p)?0:p.id % 11].split("")
      .map(Number);
    Object.assign(p, { x: p.t ? 14 - x : x, y });
  }
  s.ball = overhaul(s)
    ? (activePlayers(s).filter(p=>p.t===t&&!isKeeper(s,p)).sort((a,b)=>Number(b.id%11===9)-Number(a.id%11===9)||depth(b,t)-depth(a,t)||a.id-b.id)[0]?.id ?? keeperId(s,t))
    : t*11+9;
  Object.assign(s.ps[s.ball], { x: 7, y: 4 });
  s.assist = null;
  delete s.loose;
}
export function start(
  ids = [0, 1],
  forms = ["4-3-3", "5-3-2"],
  mode = "Standard",
  seed = 1,
  drill = 0,
  ruleset = "overhaul",
) {
  const ps = ids.flatMap((c, t) =>
    [...squads[c]].map((k, i) => ({
      id: t * 11 + i,
      t,
      name: names[c * 11 + i],
      role: roles[k],
      stats: [...profiles[k]].map(Number),
      e: 100,
      used: 0,
      mp: false,
    })),
  );
  let first = drill ? 0 : seed % 2;
  const s = {
    ps,
    ruleset: ruleset === "classic" ? "classic" : ruleset==="revised"?"revised":"overhaul",
    ids,
    forms,
    first,
    t: first,
    mode,
    seed,
    drill,
    turn: 0,
    cp: 4,
    log: [],
    score: [0, 0],
    stats: [0, 1].map(() => ({
      shots: 0,
      xG: 0,
      passes: 0,
      complete: 0,
      tackles: 0,
      won: 0,
      interceptions: 0,
      possession: 0,
      moves: 0,
      sprints: 0,
      clearances: 0,
      receptionsFailed: 0,
    })),
  };
  kickoff(s, first);
  if (revised(s)) for (const p of ps) p.stats.push(p.stats[3]);
  if(overhaul(s)){
    s.keepers=[0,11]; s.pending=null;
    for(const p of ps) Object.assign(p,{active:true,yellows:0,sprintUsed:false});
  }
  refreshMP(s);
  if (drill === 1) {
    s.ball = 1;
    Object.assign(ps[9], { x: 7, y: 4 });
  }
  if (drill === 2) {
    s.ball = 15;
    Object.assign(ps[9], { x: ps[15].x - 1, y: ps[15].y - 1 });
  }
  if (drill === 3) Object.assign(ps[9], { x: 13, y: 4 });
  if (drill === 4) {
    s.score[0] = 1;
    s.turn = 44;
    s.ball = 20;
    Object.assign(ps[9], { x: 7, y: 4 });
    Object.assign(ps[20], { x: 3, y: 5 });
  }
  if(drill>=5&&overhaul(s)){
    const place=(id,x,y)=>{
      const occupant=activePlayers(s).find(o=>o.id!==id&&o.x===x&&o.y===y);
      if(occupant)Object.assign(occupant,{x:ps[id].x,y:ps[id].y});
      Object.assign(ps[id],{x,y});
    };
    if(drill===5){place(8,11,1);place(9,12,4);place(12,13,1);s.ball=8;}
    if(drill===6){place(1,2,4);place(15,0,3);s.ball=15;}
    if(drill===7){place(9,12,4);place(11,13,2);s.ball=9;}
  }
  return s;
}
// Include both squares where the line passes exactly between their centres.
export function line(a, b) {
  const cells = [],
    n = dist(a, b);
  for (let i = 1; i < n; i++) {
    const axis = (k) => {
      const numerator = a[k] * (n - i) + b[k] * i;
      const floor = Math.floor(numerator / n);
      const remainder = numerator - floor * n;
      return remainder * 2 === n ? [floor, floor + 1] : [floor + Number(remainder * 2 > n)];
    };
    for (let x of axis("x")) for (let y of axis("y")) cells.push({ x, y });
  }
  return cells;
}
export function limit(s) {
  return Math.max(
    7,
    depth(s.ps[s.ball] || s.loose, s.t),
    activePlayers(s)
      .filter((p) => p.t !== s.t)
      .map((p) => depth(p, s.t))
      .sort((a, b) => b - a)[1] ?? 14,
  );
}
// Each outcome occupies an integer interval on one roll. The UI uses this same distribution.
export function passPreview(s, p, q, loft = false) {
  const opp = activePlayers(s).filter(o => o.t !== p.t);
  const d = dist(p, q), A = near(opp, p), R = near(opp, q);
  const PAS = rating(p, 0), CON = rating(q, 1);
  const tuned = overhaul(s);
  const markers = opp.filter(o=>dist(o,q)===1)
    .sort((a,b)=>rating(b,7)-rating(a,7)||a.id-b.id);
  const marking = R===0 ? "Unmarked" : R===1 ? "Marked" : "Double marked";
  // Distance and pressure affect the delivery. A contested first touch uses
  // control against the best nearby interceptor, with a second marker closing space.
  const execution = tuned ? (loft
    ? clamp(96 + 2*(PAS-3) - 2*(d-3) - 5*A, 55, 99)
    : clamp(99 + 2*(PAS-3) - Math.max(0,d-2) - 5*A, 60, 99)) : loft
    ? clamp(86 + 4 * (PAS - 3) - 3 * (d - 3) - 6 * A, 45, 96)
    : clamp(94 + 4 * (PAS - 3) - 4 * Math.max(0, d - 2) - 6 * A, 55, 98);
  const duel = CON-3 - (markers.length ? rating(markers[0],7)-3 : 0);
  const reception = tuned ? (R===0
    ? clamp((loft?98:99) + 2*(CON-3), 90, 100)
    : R===1 ? clamp((loft?48:55)+5*duel,25,75)
    : clamp((loft?15:19)+3*duel,5,31)) : loft
    ? clamp(95 + 3 * (CON - 3) - 8 * R, 45, 100)
    : clamp(98 + 3 * (CON - 3) - 6 * R, 50, 100);
  const lane = loft ? [] : line(p, q);
  const threats = opp.map(o => {
    const direct = lane.some(c => dist(c,o) === 0);
    // Only an actual block can also affect a pass at either endpoint.
    if(tuned && !direct && (dist(o,q)===1 || dist(o,p)===1)) return null;
    const first = lane.find(c => dist(c,o) <= 1);
    if (!first) return null;
    const index = dist(p,first);
    const INT = rating(o,7);
    return {id:o.id, direct, index, rating:INT, cells:lane.filter(c=>dist(c,o)<=1),
      risk: direct ? clamp(50+5*(INT-3)-4*(PAS-3),25,65) : tuned ? clamp(8+2*(INT-3)-(PAS-3),3,15) : clamp(17+4*(INT-3)-2*(PAS-3),5,30)};
  }).filter(Boolean).sort((a,b)=>a.index-b.index || Number(b.direct)-Number(a.direct) || b.rating-a.rating || a.id-b.id);
  let remaining = execution;
  const outcomes = [{kind:"misplaced", odds:100-execution}];
  for (const threat of threats) {
    threat.odds = Math.round(remaining * threat.risk / 100);
    remaining -= threat.odds;
    outcomes.push({kind:"intercepted", id:threat.id, odds:threat.odds});
  }
  const failed = Math.round(remaining * (100-reception) / 100);
  const marker = markers[0];
  outcomes.push({kind:"reception", id:marker?.id, odds:failed});
  remaining -= failed;
  outcomes.push({kind:"complete", odds:remaining});
  return { execution, reception, threats, outcomes, chance:remaining, A, R, d, lane, ...(tuned ? {marking,markers:markers.map(o=>o.id)} : {}) };
}
export function shotPreview(s,p,y,cross=false){
  const t=p.t, q={x:t?-1:15,y}, opp=activePlayers(s).filter(o=>o.t!==t);
  const g=s.ps[keeperId(s,1-t)], lane=line(p,q);
  const B=Math.min(2,opp.filter(o=>!isKeeper(s,o)&&lane.some(c=>dist(c,o)===0)).length);
  const Q=near(opp,p), dx=q.x-p.x,dy=q.y-p.y,len2=dx*dx+dy*dy;
  const projection=((g.x-p.x)*dx+(g.y-p.y)*dy)/len2;
  const f=clamp(projection,0,1), L=Math.hypot(g.x-p.x-f*dx,g.y-p.y-f*dy);
  const gDepth=depth(g,g.t), direct=lane.some(c=>dist(c,g)===0);
  const onTarget=clamp(clamp(96+7*(rating(p,2)-3)-8*(15-depth(p,t))-5*Math.abs(p.y-y)-11*B-6*Q,8,95)-(cross?5:0),8,95);
  const saveIfOn=projection<0||projection>1?0:Math.round(clamp(18+7*(rating(g,6)-3)+14*Number(direct)+4*gDepth*Number(direct)-10*L-5*gDepth*Number(!direct),0,85));
  const save=Math.round(onTarget*saveIfOn/100), goal=onTarget-save, miss=100-onTarget;
  return {type:"shot",chance:goal,onTarget,saveIfOn,save,miss,L,gDepth,direct,B,Q,lane,keeper:g.id,outcomes:[{kind:"goal",odds:goal},{kind:"save",odds:save},{kind:"miss",odds:miss}]};
}
export function tacklePreview(s,p,b,path=[]){
  const slide=path.length>0, landing=slide?path.at(-1):p;
  const own=activePlayers(s).filter(o=>o.t===p.t&&o.id!==p.id), opp=activePlayers(s).filter(o=>o.t!==p.t);
  const D=near(own,b),U=near(opp,b),TCK=rating(p,3),CON=rating(b,1);
  const stand=clamp(50+10*(TCK-CON)+8*D-5*U,10,90);
  const chance=slide?clamp(stand-5-5*Math.max(0,path.length-1),10,85):stand;
  const F=clamp((slide?45:20)-4*(TCK-3),5,70),Y=clamp((slide?20:3)-2*(TCK-3),0,F);
  const foul=Math.round((100-chance)*F/100),booking=Math.round((100-chance)*Y/100),penalty=box(b,p.t)?foul:0;
  return {type:"tackle",chance,foul,booking,penalty,D,U,F,Y,landing:{x:landing.x,y:landing.y},path,
    outcomes:[{kind:"win",odds:chance},{kind:"clean",odds:100-chance-foul},{kind:"foul",odds:foul-booking},{kind:"yellow",odds:booking}]};
}
export function crossPreview(s,p,q,y){
  const opp=activePlayers(s).filter(o=>o.t!==p.t), A=near(opp,p),R=near(opp,q),d=dist(p,q);
  const delivery=clamp(76+5*(rating(p,0)-3)+3*(rating(q,1)-3)-3*Math.max(0,d-3)-6*A-10*R+4*Number(q.y>=3&&q.y<=5)-3*(14-depth(q,p.t)),20,90);
  const shot=shotPreview(s,q,y,true), goal=Math.round(delivery*shot.chance/100);
  const save=shot.chance===100?0:Math.round((delivery-goal)*shot.save/(100-shot.chance));
  const miss=delivery-goal-save, marker=opp.filter(o=>dist(o,q)===1).sort((a,b)=>rating(b,7)-rating(a,7)||a.id-b.id)[0]?.id;
  return {type:"cross",chance:goal,delivery,shot,A,R,d,marker,outcomes:[{kind:"goal",odds:goal},{kind:"save",odds:save},{kind:"miss",odds:miss},{kind:"failed",odds:100-delivery}]};
}
export function penaltyPreview(s,p){
  const g=s.ps[keeperId(s,1-p.t)], chance=clamp(76+5*(rating(p,2)-3)-4*(rating(g,6)-3),55,95);
  const save=Math.round(.7*(100-chance)),miss=100-chance-save;
  return {type:"penalty",chance,save,miss,outcomes:[{kind:"goal",odds:chance},{kind:"save",odds:save},{kind:"miss",odds:miss}]};
}
const draw=s=>{s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return Math.floor(s.seed*100/4294967296);};
const resolveOdds=(outcomes,roll)=>outcomes.find(o=>{if(roll<o.odds)return true;roll-=o.odds;return false;});
const inPitch = c => Number.isInteger(c.x) && Number.isInteger(c.y) && c.x>=0 && c.x<15 && c.y>=0 && c.y<9;
export function canReposition(s, p, q) {
  return revised(s) && !s.pending && !s.half && !finished(s) && s.cp>0 && isActive(p)&&p.t===s.t && !isKeeper(s,p) &&
    p.mp && p.e>=moveCost(s) && s.ball!==p.id && inPitch(q) && dist(p,q)===1 &&
    !activePlayers(s).some(o=>dist(o,q)===0) && (s.ball!=null || dist(s.loose,q)!==0);
}
export function planStamp(s) {
  return JSON.stringify([s.ruleset,s.turn,s.t,s.cp,s.ball,s.loose,s.forms,s.pending,s.keepers,s.ps.map(p=>[p.x,p.y,p.e,p.mp,p.used,p.active,p.sprintUsed,p.tried])]);
}
function validatePlan(s, plan) {
  if (!revised(s) || plan.invalid?.length || plan.stamp !== planStamp(s) || !Array.isArray(plan.moves) || plan.moves.length===0 || plan.moves.length>(overhaul(s)?30:10)) throw Error("Movement plan is stale or empty");
  const temp = {...s, ps:s.ps.map(p=>({...p}))};
  if(plan.kind==="GroupPlan"){
    if(!overhaul(s)||!Array.isArray(plan.selected)||!Number.isInteger(plan.distance)||plan.distance<1||plan.distance>3||!Number.isInteger(plan.dx)||!Number.isInteger(plan.dy)||Math.abs(plan.dx)>1||Math.abs(plan.dy)>1||(!plan.dx&&!plan.dy))throw Error("Invalid group plan");
    const counts=new Map();
    for(const m of plan.moves){
      const count=(counts.get(m.id)||0)+1;counts.set(m.id,count);
      if(!plan.selected.includes(m.id)||m.x-m.fromX!==plan.dx||m.y-m.fromY!==plan.dy||count>plan.distance||count>(plan.overrides?.[m.id]??plan.distance))throw Error("Invalid group path");
    }
  }
  for (const move of plan.moves) {
    const p = temp.ps[move.id];
    if (!canReposition(temp,p,move) || move.fromX!==p.x || move.fromY!==p.y) throw Error("Illegal movement plan");
    spendMove(temp,p,move);
  }
  return temp.ps;
}
function looseNear(s, target) {
  s.ball = null;
  s.loose = Array.from({length:135},(_,i)=>({x:i%15,y:Math.floor(i/15)}))
    .filter(c=>!activePlayers(s).some(o=>dist(o,c)===0))
    .sort((a,b)=>dist(a,target)-dist(b,target)||a.y-b.y||a.x-b.x)[0];
}
export function legal(s, id) {
  const p = s.ps[id],
    t = s.t,
    res = [],
    b = s.ps[s.ball];
  if (!isActive(p)||s.half||finished(s)) return res;
  if(s.pending){
    if(p.t!==s.pending.team)return res;
    const outfield=activePlayers(s).filter(q=>q.t===p.t&&!isKeeper(s,q));
    if(s.pending.kind==="keeper"&&!isKeeper(s,p))return [{kind:"DesignateKeeper",id:p.id,x:p.x,y:p.y,cost:0,energy:0,chance:100}];
    if(s.pending.kind==="penalty"&&(!isKeeper(s,p)||!outfield.length)){
      const preview=penaltyPreview(s,p);
      return [{kind:"Penalty",id:p.id,x:p.x,y:p.y,cost:0,energy:0,chance:preview.chance,preview}];
    }
    return res;
  }
  if(p.t !== t || (!revised(s) && p.used >= 2) || s.cp<=0) return res;
  const own = activePlayers(s).filter((q) => q.t === t),
    opp = activePlayers(s).filter((q) => q.t !== t);
  const add = (kind, q, cost, energy, chance = 100, rival = null, why = "", extra = {}) => {
    if (s.cp >= cost && p.e >= energy && (cost === 0 || p.used < 2))
      res.push({
        id,
        kind,
        x: q.x,
        y: q.y,
        to: q.id,
        cost,
        energy,
        chance,
        rival: rival?.id,
        why,
        ...extra,
      });
  };
  const best = (q) => (a, b) =>
    rating(b, 3) - rating(a, 3) || dist(a, q) - dist(b, q) || a.id - b.id;
  const A = near(opp, p);
  if (b === p) {
    const off = limit(s);
    for (const q of own) {
      const d = dist(p, q),
        R = near(opp, q);
      if (!d || d > 8 || depth(q, t) > off) continue;
      if(overhaul(s)&&depth(p,t)>=10&&[0,1,7,8].includes(p.y)&&box(q,1-t)&&q.e>=3){
        for(const goalY of [3,4,5]){const preview=crossPreview(s,p,q,goalY);add("Cross",q,2,2,preview.chance,null,"Delivery → first-time shot · ends turn",{preview,goalY});}
      }
      const lane = line(p, q);
      for (const loft of [false, true]) {
        if (loft ? d < 3 : d > 5) continue;
        if (revised(s)) {
          const preview = passPreview(s,p,q,loft);
          add(loft ? "Loft" : "Pass",q,loft?2:1,loft?2:1,preview.chance,null,
            d+" cells · "+(loft?"Over the ground lane":preview.threats.length+" lane threats")+" · "+A+" pressing", {preview});
          continue;
        }
        const threats = opp
          .map((o) => ({
            o,
            l:
              !loft && lane.some((c) => !dist(c, o))
                ? 2
                : dist(q, o) === 1 ||
                    (!loft && lane.some((c) => dist(c, o) === 1))
                  ? 1
                  : 0,
          }))
          .filter((v) => v.l)
          .sort((a, b) => b.l - a.l || best(q)(a.o, b.o));
        const { o, l = 0 } = threats[0] || {};
        const base =
          4 * (rating(p, 0) - 3) +
          3 * (rating(q, 1) - 3) -
          6 * A -
          3 * (o ? rating(o, 3) - 3 : 0);
        const chance = loft
          ? 86 + base - 3 * (d - 3) - 7 * R - 10 * l
          : 94 + base - 4 * Math.max(0, d - 2) - 5 * R - 13 * l;
        add(
          loft ? "Loft" : "Pass",
          q,
          loft ? 2 : 1,
          loft ? 2 : 1,
          clamp(chance, 15, loft ? 96 : 98),
          o,
          d +
            " cells · " +
            (o ? "Watch " + o.name : "Clear lane") +
            " · " +
            A +
            " pressing",
        );
      }
    }
    if (revised(s)) {
      for(let y=0;y<9;y++) for(let x=0;x<15;x++) {
        const q={x,y}, d=dist(p,q);
        if(d>=3 && d<=8 && depth(q,t)-depth(p,t)>=2 && !activePlayers(s).some(o=>dist(o,q)===0))
          add("Clearance",q,1,3,100,null,"Clear upfield to a loose ball · ends your turn");
      }
    }
    if (depth(p, t) >= 10)
      for (const y of [3, 4, 5]) {
        const q = { x: t ? -1 : 15, y },
          lane = line(p, q),
          g = opp[0];
        if(overhaul(s)){
          const preview=shotPreview(s,p,y);
          add("Shoot",q,2,3,preview.chance,null,preview.B+" blocking · "+preview.Q+" pressing",{preview});
          continue;
        }
        const B = Math.min(
          2,
          opp.slice(1).filter((o) => lane.some((c) => !dist(o, c))).length,
        );
        const chance =
          78 +
          7 * (rating(p, 2) - rating(g, 6)) -
          8 * (15 - depth(p, t)) -
          5 * Math.abs(p.y - y) -
          11 * B -
          6 * A -
          (Math.abs(g.y - y) <= 1 ? 8 : 0);
        add(
          "Shoot",
          q,
          2,
          3,
          clamp(chance, 4, 80),
          null,
          B + " blocking · " + A + " pressing",
        );
      }
  } else if (b && b.t !== t && dist(p, b) === 1 && !p.tried) {
    const D = Math.min(2, near(own, b, 3) - 1),
      U = near(opp, b);
    if(overhaul(s)){
      const preview=tacklePreview(s,p,b);
      add("Tackle",b,1,4,preview.chance,b,D+" supporting · "+U+" protecting",{preview});
    }else add(
      "Tackle",
      b,
      1,
      4,
      clamp(50 + 10 * (rating(p, 3) - rating(b, 1)) + 8 * D - 5 * U, 10, 90),
      b,
      D + " supporting · " + U + " protecting",
    );
  }
  if(overhaul(s)&&b&&b.t!==t&&!p.tried&&!p.sprintUsed&&!isKeeper(s,p)&&s.cp>=2&&p.e>=8&&dist(p,b)>=2&&dist(p,b)<=sprintRange(p)){
    // Target the carrier, but only traverse empty cells and finish adjacent.
    const queue=[{x:p.x,y:p.y,path:[]}], visited=new Set([p.x+15*p.y]);
    let path=null;
    for(const c of queue){
      if(c.path.length&&dist(c,b)===1){path=c.path;break;}
      if(c.path.length>=sprintRange(p)-1)continue;
      for(let y=c.y-1;y<=c.y+1;y++)for(let x=c.x-1;x<=c.x+1;x++){
        const q={x,y},key=x+15*y;
        if(!inPitch(q)||visited.has(key)||activePlayers(s).some(o=>dist(o,q)===0))continue;
        visited.add(key);queue.push({...q,path:[...c.path,q]});
      }
    }
    if(path){const preview=tacklePreview(s,p,b,path);add("Slide tackle",b,2,8,preview.chance,b,"Sprint-range challenge · lands beside carrier",{preview,path});}
  }
  // Breadth-first reachability. Stop a run immediately on a loose ball.
  const seen = new Set([p.x + 15 * p.y]),
    queue = [{ ...p, n: 0 }];
  const range = b === p || s.cp < 2 || (overhaul(s)?p.sprintUsed:(revised(s) && id%11!==0 && !p.mp)) ? 1 : sprintRange(p);
  for (const c of queue) {
    if (c.n >= range) continue;
    for (let x = c.x - 1; x <= c.x + 1; x++)
      for (let y = c.y - 1; y <= c.y + 1; y++) {
        const q = { x, y, n: c.n + 1 },
          key = x + 15 * y;
        if (
          x < 0 ||
          x > 14 ||
          y < 0 ||
          y > 8 ||
          seen.has(key) ||
          activePlayers(s).some((o) => !dist(o, q))
        )
          continue;
        if (isKeeper(s,p) && !box(q,t)) continue;
        seen.add(key);
        if (b === p) {
          const o = opp
            .filter((o) => dist(o, q) === 1 || dist(o, p) === 1)
            .sort(best(q))[0];
          add(
            "Dribble",
            q,
            1,
            3,
            o
              ? clamp(
                  80 +
                    8 * (rating(p, 1) - rating(o, 3)) -
                    8 * near(opp, q, 3) -
                    6 * Number(A > 0),
                )
              : 100,
            o,
            o ? "Against " + o.name : "Open space",
          );
        } else {
          if (!revised(s)) {
            if (q.n === 1) add("Move", q, 1, 2);
            else add("Sprint", q, 2, 6);
          } else if (q.n === 1) {
            if (!b && !dist(q,s.loose)) add("Collect",q,1,2,100,null,"Recover the loose ball",{mp:!isKeeper(s,p) && p.mp ? 1 : 0});
            else if(isKeeper(s,p)) add("Move",q,1,2,100,null,"Keeper movement");
            else if(canReposition(s,p,q)) add("Reposition",q,0,moveCost(s),100,null,"One personal movement point",{mp:1});
          } else if (overhaul(s)?!p.sprintUsed:(id%11===0 || p.mp)) {
            add("Sprint",q,2,6,100,null,"Sprint "+q.n+" cells",{mp:overhaul(s)||isKeeper(s,p)?0:1});
          }
          if (b || dist(q, s.loose)) queue.push(q);
        }
      }
  }
  return res;
}
function advanceTurn(s,goal=false,scorer=s.t){
  const t=s.t;
  if(s.ball!=null)s.stats[goal&&overhaul(s)?scorer:s.ps[s.ball].t].possession++;
  s.turn++;s.cp=4;
  for(const p of s.ps){
    p.used=0;p.tried=false;
    if(overhaul(s))p.sprintUsed=false;
    if(!(s.turn%2)&&isActive(p))p.e=Math.min(100,p.e+(p.stats[5]>=4?2:1)+(s.turn===24?15:0));
  }
  s.t=s.turn===24?1-s.first:1-t;
  refreshMP(s);
  s.half=s.turn===24;
  if(goal&&s.turn<48&&!s.half)kickoff(s,overhaul(s)?1-scorer:s.t);
}
function log(s,t,msg){s.log.unshift({turn:s.turn,t,msg});}
function shotResult(s,t,p,preview,outcome,assist=null){
  const m=s.stats[t];
  bump(m,"shots");m.xG+=preview.chance/100;
  s.assist=null;delete s.loose;
  if(outcome==="goal"){
    s.score[t]++;s.ball=p.id;
    return "GOAL!"+(assist!=null?" · Assist "+s.ps[assist].name:"");
  }
  s.ball=keeperId(s,1-t);
  if(outcome==="save"){bump(s.stats[1-t],"saves");return "Saved";}
  return preview.B?"Blocked / wide":"Wide";
}
function foul(s,p,b,booking){
  const m=s.stats[p.t],pen=box(b,p.t);
  bump(m,"fouls");if(pen)bump(s.stats[b.t],"penalties");
  s.assist=null;
  let message=pen?"Penalty awarded":"Free kick awarded";
  const restart=pen?{kind:"penalty",team:b.t}:null;
  if(booking){
    p.yellows=(p.yellows??0)+1;bump(m,"yellows");message+=" · Yellow card";
    if(p.yellows>=2){
      p.active=false;p.mp=0;bump(m,"reds");message+=" · Sent off (second yellow)";
      if(activePlayers(s).filter(o=>o.t===p.t).length<7){s.abandoned={winner:b.t,turn:s.turn};s.pending=null;return message+" · Match abandoned";}
      if(isKeeper(s,p)){
        s.pending={kind:"keeper",team:p.t,cell:{x:p.x,y:p.y},restart};
        return message+" · Choose emergency keeper";
      }
    }
  }
  s.pending=restart;
  return message;
}
function pendingAction(s,request){
  if(!request)throw Error("Resolve restart first");
  const a=legal(s,request.id).find(v=>v.kind===request.kind&&v.x===request.x&&v.y===request.y);
  if(!a)throw Error("Illegal restart action");
  const pending=s.pending,p=s.ps[a.id];
  if(a.kind==="DesignateKeeper"){
    s.keepers[p.t]=p.id;p.stats[6]=1;p.mp=0;
    Object.assign(p,pending.cell);
    log(s,p.t,p.name+" · Emergency goalkeeper");
    s.pending=pending.restart;
    if(!s.pending)advanceTurn(s);
    return;
  }
  const outcome=resolveOdds(a.preview.outcomes,draw(s)).kind;
  if(outcome==="goal")bump(s.stats[p.t],"penaltiesScored");
  const msg=shotResult(s,p.t,p,a.preview,outcome);
  s.pending=null;
  log(s,p.t,p.name+" · Penalty · "+msg+" ("+a.chance+"%)");
  advanceTurn(s,outcome==="goal",p.t);
}
export function play(s, request) {
  if (s.half || finished(s)) throw Error("Inactive match");
  if(s.pending)return pendingAction(s,request);
  const t = s.t,
    m = s.stats[t];
  if (["TeamPlan","GroupPlan"].includes(request?.kind)) {
    const next = validatePlan(s,request);
    s.ps = next;
    s.planTurn = s.turn;
    if(request.kind==="GroupPlan")bump(m,"groupPlans");
    m.moves = (m.moves ?? 0) + request.moves.length;
    s.log.unshift({turn:s.turn,t,msg:request.label + " · "+request.moves.length+" movement steps ("+request.moves.map(v=>s.ps[v.id].name).join(", ")+")"});
    return;
  }
  let end = !request,
    goal = false;
  if (request) {
    const a = legal(s, request.id).find(
      (v) => v.kind === request.kind && v.x === request.x && v.y === request.y && (v.kind!=="Cross"||v.goalY===request.goalY),
    );
    if (!a) throw Error("Illegal command");
    const p = s.ps[a.id],
      q = s.ps[a.to],
      k = a.kind;
    let roll = 0;
    if (a.preview || a.chance < 100) {
      roll=draw(s);
    }
    const ok = roll < a.chance;
    p.e -= a.energy;
    if (a.cost) p.used++;
    if (a.mp) p.mp=overhaul(s)?p.mp-a.mp:false;
    if(overhaul(s)&&["Sprint","Slide tackle"].includes(k))p.sprintUsed=true;
    s.cp -= a.cost;
    let msg = k + (q ? " to " + q.name : "");
    if(overhaul(s)&&k==="Shoot"){
      const outcome=resolveOdds(a.preview.outcomes,roll).kind;
      end=true;goal=outcome==="goal";msg=shotResult(s,t,p,a.preview,outcome,s.assist);
    }else if(k==="Cross"){
      bump(m,"crosses");m.crossXG=(m.crossXG??0)+a.chance/100;
      const outcome=resolveOdds(a.preview.outcomes,roll).kind;
      end=true;
      if(outcome==="failed"){
        s.assist=null;
        if(a.preview.marker!=null){s.ball=a.preview.marker;delete s.loose;bump(s.stats[1-t],"interceptions");}
        else looseNear(s,q);
        msg="Cross failed";
      }else{
        bump(m,"crossesComplete");q.e-=3;goal=outcome==="goal";
        if(goal)bump(m,"crossGoals");
        msg="Cross to "+q.name+" · "+shotResult(s,t,q,a.preview.shot,outcome,p.id);
      }
    }else if(overhaul(s)&&["Tackle","Slide tackle"].includes(k)){
      p.tried=true;bump(m,"tackles");if(k==="Slide tackle"){bump(m,"slides");Object.assign(p,a.preview.landing);}
      const outcome=resolveOdds(a.preview.outcomes,roll).kind;
      if(outcome==="win"){s.ball=p.id;s.assist=null;bump(m,"won");if(k==="Slide tackle")bump(m,"slidesWon");msg=k+" · Won the ball";}
      else if(outcome==="clean"){msg=k+" · Clean failure";}
      else {end=true;msg=k+" · "+foul(s,p,q,outcome==="yellow");}
    }else if (k === "Shoot") {
      m.shots++;
      m.xG += a.chance / 100;
      end = true;
      goal = ok;
      if (ok) {
        s.score[t]++;
        msg =
          "GOAL!" +
          (s.assist != null ? " · Assist " + s.ps[s.assist].name : "");
      } else {
        s.ball = (1 - t) * 11;
        msg =
          roll < a.chance + Math.round(0.6 * (100 - a.chance))
            ? "Saved"
            : a.why.startsWith("0")
              ? "Wide"
              : "Blocked";
      }
      s.assist = null;
    } else if (k === "Clearance") {
      m.clearances = (m.clearances ?? 0) + 1;
      s.assist = null;
      s.ball = null;
      s.loose = {x:a.x,y:a.y};
      end = true;
      msg = "Cleared upfield · loose ball";
    } else if (a.preview) {
      m.passes++;
      let remainingRoll=roll;
      const outcome=a.preview.outcomes.find(o=>{if(remainingRoll<o.odds)return true;remainingRoll-=o.odds;return false;});
      if(outcome.kind==="complete"){
        m.complete++;
        s.ball=q.id;
        s.assist=p.id;
        msg=k+" to "+q.name;
      } else {
        end=true;
        s.assist=null;
        if(outcome.kind==="reception") m.receptionsFailed=(m.receptionsFailed??0)+1;
        if(outcome.id!=null){
          s.ball=outcome.id;
          delete s.loose;
          s.stats[1-t].interceptions++;
          msg=(outcome.kind==="reception"?"Failed control · lost to ":"Intercepted by ")+s.ps[outcome.id].name;
        } else {
          looseNear(s,q);
          msg=outcome.kind==="reception"?"Failed control · loose ball":"Misplaced pass · loose ball";
        }
      }
    } else if (k === "Tackle") {
      p.tried = true;
      m.tackles++;
      if (ok) {
        s.ball = p.id;
        s.assist = null;
        m.won++;
      }
      msg = ok ? "Won the ball" : "Tackle missed";
    } else if (!ok) {
      if (q) m.passes++;
      end = true;
      s.assist = null;
      s.ball = a.rival ?? null;
      if (s.ball != null) {
        msg = "Lost to " + s.ps[s.ball].name;
        if (q) s.stats[1 - t].interceptions++;
      } else {
        s.loose = Array.from({ length: 135 }, (_, i) => ({
          x: i % 15,
          y: Math.floor(i / 15),
        }))
          .filter((c) => !activePlayers(s).some((o) => !dist(o, c)))
          .sort((a, b) => dist(a, q) - dist(b, q))[0];
        msg = "Loose ball";
      }
    } else if (q) {
      m.passes++;
      m.complete++;
      s.ball = q.id;
      s.assist = p.id;
    } else {
      p.x = a.x;
      p.y = a.y;
      if (k === "Sprint") m.sprints = (m.sprints ?? 0) + 1;
      else if (k === "Reposition" || k === "Move") m.moves = (m.moves ?? 0) + 1;
      if (s.ball == null && !dist(p, s.loose)) {
        s.ball = p.id;
        delete s.loose;
        msg = "Recovered possession";
      }
    }
    s.log.unshift({
      turn: s.turn,
      t,
      msg:
        p.name + " · " + msg + (a.chance < 100 ? " (" + a.chance + "%)" : ""),
    });
  }
  if(!s.pending&&!finished(s)&&(!s.cp||end))advanceTurn(s,goal,t);
}
export function resume(s, forms) {
  if (!s.half || !forms.every((f) => Object.hasOwn(shapes, f)))
    throw Error("Invalid restart");
  s.forms = forms;
  s.half = false;
  delete s.loose;
  kickoff(s, s.t);
}
