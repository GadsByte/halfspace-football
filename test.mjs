import assert from "node:assert/strict";
import { start as newMatch, legal, play, resume, shapes, line, passPreview, revised, planStamp, dist } from "./engine.mjs";
import { choose } from "./ai.mjs";
import { makePlan, availableInstructions } from "./tactics.mjs";
const start=(ids,forms,mode,seed,drill)=>newMatch(ids,forms,mode,seed,drill,"classic");
const check = (s) => {
  assert.equal(new Set(s.ps.map((p) => p.x + 15 * p.y)).size, 22);
  assert(
    s.ps.every(
      (p) =>
        p.e >= 0 &&
        p.e <= 100 &&
        p.used <= 2 &&
        p.x >= 0 &&
        p.x <= 14 &&
        p.y >= 0 &&
        p.y <= 8,
    ),
  );
  assert(s.cp > 0 && s.cp <= 4);
  assert(
    s.ps[s.ball]
      ? !s.loose
      : s.loose && !s.ps.some((p) => p.x === s.loose.x && p.y === s.loose.y),
  );
};
for (const a of Object.keys(shapes))
  for (const b of Object.keys(shapes))
    for (let i = 0; i < 5; i++) check(start([0, 1], [a, b], "Standard", 42, i));
const s = start(),
  copy = structuredClone(s);
assert.throws(() => play(s, { id: 0, kind: "Move", x: 1, y: 1 }));
legal(s, 20);
assert.deepEqual(s, copy);
assert.equal(line({ x: 0, y: 0 }, { x: 2, y: 1 }).length, 2);
let goals = 0,
  shots = 0;
for (let i = 0; i < 24; i++) {
  const m = start(
    [i % 4, (i + 1) % 4],
    undefined,
    ["Easy", "Standard", "Expert"][i % 3],
    i * 18571,
  );
  let n = 0;
  while (m.turn < 48) {
    if (m.half) resume(m, m.forms);
    play(m, choose(m));
    check(m);
    assert(++n <= 192);
  }
  goals += m.score[0] + m.score[1];
  shots += m.stats[0].shots + m.stats[1].shots;
}
console.log({ goals, shots, matches: 24 });
// Restart, aim, handover and deterministic saves
const shot = start([0, 1], undefined, "Standard", 77, 3);
const aims = legal(shot, 9).filter((a) => a.kind === "Shoot");
assert.equal(aims.length, 3);
const replay = structuredClone(shot);
play(shot, aims[1]);
play(replay, aims[1]);
assert.deepEqual(shot, replay);
assert.equal(shot.turn, 1);
assert.equal(shot.stats[0].shots, 1);
const half = start();
for (let i = 0; i < 24; i++) play(half, null);
assert(half.half);
assert.throws(() => play(half, null));
resume(half, ["4-4-2", "4-3-3"]);
assert.equal(half.ps[half.ball].t, half.t);
check(half);
const trap = start([0, 1], undefined, "Standard", 123, 2);
assert(legal(trap, 9).some((a) => a.kind === "Tackle"));
const off = start([0, 1], undefined, "Standard", 42, 3);
Object.assign(off.ps[10], { x: 14, y: 3 });
assert(!legal(off, 9).some((a) => a.to === 10));

// The revised rules use exactly one roll for a full passing outcome distribution.
const p={id:1,t:0,x:2,y:4,e:100,stats:[3,3,3,3,3,3,0,3]};
const q={...p,id:2,x:6}, enemy=(id,x,y)=>({...p,id,t:1,x,y});
let board={ps:[p,q]};
const clear=passPreview(board,p,q);
board={ps:[p,q,enemy(11,4,4)]};
const direct=passPreview(board,p,q);
assert.equal(direct.chance,42);
assert.deepEqual(direct.outcomes.map(o=>o.odds),[14,43,1,42]);
const nearby=passPreview({ps:[p,q,enemy(11,4,3)]},p,q);
const double=passPreview({ps:[p,q,enemy(11,3,4),enemy(12,5,4)]},p,q);
assert(clear.chance>nearby.chance && nearby.chance>direct.chance && direct.chance>double.chance);
assert.equal(passPreview(board,p,q,true).threats.length,0);
assert.equal(passPreview(board,p,q,true).chance,passPreview({ps:[p,q]},p,q,true).chance);
for(const fixture of [clear,direct,nearby,double]) assert.equal(fixture.outcomes.reduce((n,o)=>n+o.odds,0),100);
assert.equal(new Set(double.threats.map(o=>o.id)).size,double.threats.length);

// Fixture with legal occupied lane, one opponent, and full-sized squads.
function passingFixture(){
  const s=newMatch([0,1],undefined,"Local versus",42,0);
  const passer=s.ps[1],receiver=s.ps[6];
  const place=(id,x,y)=>{
    const occupant=s.ps.find(o=>o.x===x&&o.y===y&&o.id!==id);
    if(occupant)Object.assign(occupant,{x:s.ps[id].x,y:s.ps[id].y});
    Object.assign(s.ps[id],{x,y});
  };
  place(1,2,4);place(6,6,4);place(15,4,4);
  s.ball=1;
  return {s,passer,receiver};
}
const f=passingFixture(), pass=legal(f.s,f.passer.id).find(o=>o.kind==="Pass"&&o.to===f.receiver.id);
assert(pass.preview.threats.some(o=>o.id===15&&o.direct));
const unchanged=structuredClone(f.s);
legal(f.s,1);makePlan(f.s,"support");
assert.deepEqual(f.s,unchanged);
const interceptStart=pass.preview.outcomes.slice(0,pass.preview.outcomes.findIndex(o=>o.id===15&&o.kind==="intercepted")).reduce((n,o)=>n+o.odds,0);
assert(pass.preview.outcomes.find(o=>o.id===15&&o.kind==="intercepted").odds>0);
let chosenSeed=0;
while(Math.floor(((Math.imul(chosenSeed,1664525)+1013904223)>>>0)*100/4294967296)!==interceptStart)chosenSeed++;
f.s.seed=chosenSeed;
const passReplay=structuredClone(f.s);
play(f.s,pass);play(passReplay,pass);
assert.deepEqual(f.s,passReplay);
assert.equal(f.s.ball,15);assert.equal(f.s.turn,1);assert.equal(f.s.stats[1].interceptions,1);

const m=newMatch([0,1],undefined,"Local versus",42);
assert.equal(m.ps.filter(p=>p.mp).length,10);
const mover=m.ps.find(p=>legal(m,p.id).some(a=>a.kind==="Reposition"));
const move=legal(m,mover.id).find(a=>a.kind==="Reposition");
const initialSeed=m.seed, initialEnergy=mover.e;
play(m,move);
assert.equal(m.cp,4);assert.equal(m.seed,initialSeed);assert.equal(mover.e,initialEnergy-2);assert.equal(mover.used,0);assert.equal(mover.mp,false);
assert(!legal(m,mover.id).some(a=>["Reposition","Sprint"].includes(a.kind)));
const runner=m.ps.find(p=>legal(m,p.id).some(a=>a.kind==="Sprint"));
const sprint=legal(m,runner.id).find(a=>a.kind==="Sprint");
play(m,sprint);assert.equal(m.cp,2);assert.equal(runner.mp,false);assert(!legal(m,runner.id).some(a=>a.kind==="Reposition"));
play(m,null);assert.equal(m.ps.filter(p=>p.mp&&p.t===m.t).length,10);

// A player with 2 CP actions used can still reposition if eligible.
const used=newMatch([0,1],undefined,"Standard",42);
const exhausted=used.ps.find(p=>legal(used,p.id).some(a=>a.kind==="Reposition"));
exhausted.used=2;
assert(legal(used,exhausted.id).some(a=>a.kind==="Reposition"));
assert(!legal(used,exhausted.id).some(a=>a.cost>0));

// Clearance guarantees a legal empty destination but forfeits remaining CP and possession.
const c=newMatch([0,1],undefined,"Standard",42,1);
const clearance=legal(c,c.ball).find(a=>a.kind==="Clearance");
assert(clearance);assert.equal(clearance.cost,1);assert.equal(clearance.chance,100);
const oldSeed=c.seed;
play(c,clearance);assert.equal(c.turn,1);assert.equal(c.ball,null);assert.deepEqual(c.loose,{x:clearance.x,y:clearance.y});
assert.equal(c.stats[0].clearances,1);assert.equal(c.seed,oldSeed);check(c);
const collector=c.ps.find(p=>p.t===c.t&&dist(p,c.loose)===1);
if(collector){assert(!legal(c,collector.id).some(a=>a.kind==="Reposition"&&dist(a,c.loose)===0));const col=legal(c,collector.id).find(a=>a.kind==="Collect");assert(col);play(c,col);assert.equal(c.ball,collector.id);check(c);}

// Every instruction must preview without mutation, validate atomically and replay identically.
for(const attacking of [true,false]){
  const fixture=newMatch([0,1],undefined,"Local versus",42,attacking?0:2);
  const snapshot=structuredClone(fixture);
  const ids=availableInstructions(fixture);
  for(const instruction of ids){
    const plan=makePlan(fixture,instruction);
    assert.deepEqual(fixture,snapshot);
    if(!plan.moves.length)continue;
    const first=plan.moves[0], edited=makePlan(fixture,instruction,{[first.id]:null});
    assert(!edited.moves.some(o=>o.id===first.id));
    const replay=structuredClone(fixture), replay2=structuredClone(fixture);
    const bad={...plan,moves:[...plan.moves,plan.moves[0]]};
    assert.throws(()=>play(replay,bad));assert.deepEqual(replay,fixture);
    play(replay,plan);play(replay2,plan);assert.deepEqual(replay,replay2);check(replay);
    assert.equal(replay.cp,4);assert.equal(replay.seed,fixture.seed);
    for(const step of plan.moves){
      assert.equal(replay.ps[step.id].mp,false);
      assert.equal(replay.ps[step.id].e,fixture.ps[step.id].e-2);
      assert.equal(replay.ps[step.id].used,0);
    }
    assert.throws(()=>play(replay,plan));
  }
}
let tacticalGoals=0,tacticalShots=0,tacticalPasses=0,tacticalComplete=0,tacticalMoves=0,tacticalClearances=0,tacticalEnergy=0;
for(let i=0;i<36;i++){
  const m=newMatch([i%4,(i+1)%4],[Object.keys(shapes)[i%3],Object.keys(shapes)[(i+1)%3]],["Easy","Standard","Expert"][i%3],i*18571);
  let n=0;
  while(m.turn<48){
    if(m.half)resume(m,m.forms);
    const pre=m.turn,a=choose(m);
    play(m,a);check(m);
    assert(m.ps.every(p=>typeof p.mp==="boolean" && (!p.mp||p.t===m.t&&p.id%11!==0)));
    if(pre===m.turn&&a?.kind==="TeamPlan")assert(m.planTurn===m.turn);
    assert(++n<=48*14);
  }
  tacticalGoals+=m.score[0]+m.score[1];
  for(const a of m.stats){tacticalShots+=a.shots;tacticalPasses+=a.passes;tacticalComplete+=a.complete;tacticalMoves+=a.moves;tacticalClearances+=a.clearances;}
  tacticalEnergy+=m.ps.reduce((v,p)=>v+p.e,0)/22;
}
console.log({matches:36,tacticalGoals,tacticalShots,tacticalPasses,tacticalComplete,tacticalMoves,tacticalClearances,meanFinalEnergy: Math.round(tacticalEnergy/36)});
