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
export const revised = (s) => s.ruleset === "revised";
export const sprintRange = (p) => rating(p, 4) < 2 ? 1 : rating(p, 4) >= 4 ? 3 : 2;
const near = (list, p, max = 2) =>
  Math.min(max, list.filter((q) => dist(q, p) === 1).length);
const clamp = (n, min = 15, max = 95) => Math.max(min, Math.min(max, n));
export function kickoff(s, t) {
  for (const p of s.ps) {
    let [x, y] = shapes[s.forms[p.t]]
      .split(" ")
      [p.id % 11].split("")
      .map(Number);
    Object.assign(p, { x: p.t ? 14 - x : x, y });
  }
  s.ball = t * 11 + 9;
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
  ruleset = "revised",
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
    ruleset: ruleset === "classic" ? "classic" : "revised",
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
  if (revised(s)) for (const p of ps) { p.stats.push(p.stats[3]); p.mp = p.t === s.t && p.id % 11 !== 0; }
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
    s.ps
      .filter((p) => p.t !== s.t)
      .map((p) => depth(p, s.t))
      .sort((a, b) => b - a)[1],
  );
}
// Each outcome occupies an integer interval on one roll. The UI uses this same distribution.
export function passPreview(s, p, q, loft = false) {
  const opp = s.ps.filter(o => o.t !== p.t);
  const d = dist(p, q), A = near(opp, p), R = near(opp, q);
  const PAS = rating(p, 0), CON = rating(q, 1);
  const execution = loft
    ? clamp(86 + 4 * (PAS - 3) - 3 * (d - 3) - 6 * A, 45, 96)
    : clamp(94 + 4 * (PAS - 3) - 4 * Math.max(0, d - 2) - 6 * A, 55, 98);
  const reception = loft
    ? clamp(95 + 3 * (CON - 3) - 8 * R, 45, 100)
    : clamp(98 + 3 * (CON - 3) - 6 * R, 50, 100);
  const lane = loft ? [] : line(p, q);
  const threats = opp.map(o => {
    const direct = lane.some(c => dist(c,o) === 0);
    const first = lane.find(c => dist(c,o) <= 1);
    if (!first) return null;
    const index = dist(p,first);
    const INT = rating(o,7);
    return {id:o.id, direct, index, rating:INT, cells:lane.filter(c=>dist(c,o)<=1),
      risk: direct ? clamp(50+5*(INT-3)-4*(PAS-3),25,65) : clamp(17+4*(INT-3)-2*(PAS-3),5,30)};
  }).filter(Boolean).sort((a,b)=>a.index-b.index || Number(b.direct)-Number(a.direct) || b.rating-a.rating || a.id-b.id);
  let remaining = execution;
  const outcomes = [{kind:"misplaced", odds:100-execution}];
  for (const threat of threats) {
    threat.odds = Math.round(remaining * threat.risk / 100);
    remaining -= threat.odds;
    outcomes.push({kind:"intercepted", id:threat.id, odds:threat.odds});
  }
  const failed = Math.round(remaining * (100-reception) / 100);
  const marker = opp.filter(o=>dist(o,q)===1).sort((a,b)=>rating(b,7)-rating(a,7)||a.id-b.id)[0];
  outcomes.push({kind:"reception", id:marker?.id, odds:failed});
  remaining -= failed;
  outcomes.push({kind:"complete", odds:remaining});
  return { execution, reception, threats, outcomes, chance:remaining, A, R, d, lane };
}
const inPitch = c => Number.isInteger(c.x) && Number.isInteger(c.y) && c.x>=0 && c.x<15 && c.y>=0 && c.y<9;
export function canReposition(s, p, q) {
  return revised(s) && !s.half && s.turn<48 && s.cp>0 && p?.t===s.t && p.id%11!==0 &&
    p.mp && p.e>=2 && s.ball!==p.id && inPitch(q) && dist(p,q)===1 &&
    !s.ps.some(o=>dist(o,q)===0) && (s.ball!=null || dist(s.loose,q)!==0);
}
export function planStamp(s) {
  return JSON.stringify([s.ruleset,s.turn,s.t,s.cp,s.ball,s.loose,s.forms,s.ps.map(p=>[p.x,p.y,p.e,p.mp,p.used])]);
}
function validatePlan(s, plan) {
  if (!revised(s) || plan.invalid?.length || plan.stamp !== planStamp(s) || !Array.isArray(plan.moves) || plan.moves.length===0 || plan.moves.length>10) throw Error("Movement plan is stale or empty");
  const temp = {...s, ps:s.ps.map(p=>({...p}))};
  for (const move of plan.moves) {
    const p = temp.ps[move.id];
    if (!canReposition(temp,p,move)) throw Error("Illegal movement plan");
    Object.assign(p,{x:move.x,y:move.y,mp:false,e:p.e-2});
  }
  return temp.ps;
}
function looseNear(s, target) {
  s.ball = null;
  s.loose = Array.from({length:135},(_,i)=>({x:i%15,y:Math.floor(i/15)}))
    .filter(c=>!s.ps.some(o=>dist(o,c)===0))
    .sort((a,b)=>dist(a,target)-dist(b,target)||a.y-b.y||a.x-b.x)[0];
}
export function legal(s, id) {
  const p = s.ps[id],
    t = s.t,
    res = [],
    b = s.ps[s.ball];
  if (!p || p.t !== t || (!revised(s) && p.used >= 2) || s.half || s.turn >= 48 || s.cp<=0) return res;
  const own = s.ps.filter((q) => q.t === t),
    opp = s.ps.filter((q) => q.t !== t);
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
        if(d>=3 && d<=8 && depth(q,t)-depth(p,t)>=2 && !s.ps.some(o=>dist(o,q)===0))
          add("Clearance",q,1,3,100,null,"Clear upfield to a loose ball · ends your turn");
      }
    }
    if (depth(p, t) >= 10)
      for (const y of [3, 4, 5]) {
        const q = { x: t ? -1 : 15, y },
          lane = line(p, q),
          g = opp[0];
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
    add(
      "Tackle",
      b,
      1,
      4,
      clamp(50 + 10 * (rating(p, 3) - rating(b, 1)) + 8 * D - 5 * U, 10, 90),
      b,
      D + " supporting · " + U + " protecting",
    );
  }
  // Breadth-first reachability. Stop a run immediately on a loose ball.
  const seen = new Set([p.x + 15 * p.y]),
    queue = [{ ...p, n: 0 }];
  const range = b === p || s.cp < 2 || (revised(s) && id%11!==0 && !p.mp) ? 1 : sprintRange(p);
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
          s.ps.some((o) => !dist(o, q))
        )
          continue;
        if (id % 11 === 0 && (depth(q, t) > 2 || y < 2 || y > 6)) continue;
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
            if (!b && !dist(q,s.loose)) add("Collect",q,1,2,100,null,"Recover the loose ball",{mp:p.id%11!==0 && p.mp ? 1 : 0});
            else if(id%11===0) add("Move",q,1,2,100,null,"Keeper movement");
            else if(canReposition(s,p,q)) add("Reposition",q,0,2,100,null,"One personal movement point",{mp:1});
          } else if (id%11===0 || p.mp) {
            add("Sprint",q,2,6,100,null,"Sprint "+q.n+" cells",{mp:id%11===0?0:1});
          }
          if (b || dist(q, s.loose)) queue.push(q);
        }
      }
  }
  return res;
}
export function play(s, request) {
  if (s.half || s.turn >= 48) throw Error("Inactive match");
  const t = s.t,
    m = s.stats[t];
  if (request?.kind === "TeamPlan") {
    const next = validatePlan(s,request);
    s.ps = next;
    s.planTurn = s.turn;
    m.moves = (m.moves ?? 0) + request.moves.length;
    s.log.unshift({turn:s.turn,t,msg:request.label + " · "+request.moves.length+" players repositioned ("+request.moves.map(v=>s.ps[v.id].name).join(", ")+")"});
    return;
  }
  let end = !request,
    goal = false;
  if (request) {
    const a = legal(s, request.id).find(
      (v) => v.kind === request.kind && v.x === request.x && v.y === request.y,
    );
    if (!a) throw Error("Illegal command");
    const p = s.ps[a.id],
      q = s.ps[a.to],
      k = a.kind;
    let roll = 0;
    if (a.preview || a.chance < 100) {
      s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
      roll = Math.floor((s.seed * 100) / 4294967296);
    }
    const ok = roll < a.chance;
    p.e -= a.energy;
    if (a.cost) p.used++;
    if (a.mp) p.mp = false;
    s.cp -= a.cost;
    let msg = k + (q ? " to " + q.name : "");
    if (k === "Shoot") {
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
          .filter((c) => !s.ps.some((o) => !dist(o, c)))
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
  if (!s.cp || end) {
    if (s.ball != null) s.stats[s.ps[s.ball].t].possession++;
    s.turn++;
    s.cp = 4;
    for (const p of s.ps) {
      p.used = 0;
      p.tried = false;
      if (!(s.turn % 2))
        p.e = Math.min(
          100,
          p.e + (p.stats[5] >= 4 ? 2 : 1) + (s.turn === 24 ? 15 : 0),
        );
    }
    s.t = s.turn === 24 ? 1 - s.first : 1 - t;
    if (revised(s)) for(const p of s.ps) p.mp = p.t===s.t && p.id%11!==0;
    s.half = s.turn === 24;
    if (goal && s.turn < 48 && !s.half) kickoff(s, s.t);
  }
}
export function resume(s, forms) {
  if (!s.half || !forms.every((f) => Object.hasOwn(shapes, f)))
    throw Error("Invalid restart");
  s.forms = forms;
  s.half = false;
  delete s.loose;
  kickoff(s, s.t);
}
