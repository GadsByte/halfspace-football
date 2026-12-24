import assert from "node:assert/strict";
import { start as engineStart, legal, play, resume, shapes, line, passPreview, revised, planStamp, dist, activePlayers, isActive, mpAllowance, keeperId, isKeeper, finished, shotPreview } from "./engine.mjs";
import { choose } from "./ai.mjs";
import { makePlan, availableInstructions, makeGroupPlan, groupIds } from "./tactics.mjs";
const newMatch=(ids,forms,mode,seed,drill,ruleset="revised")=>engineStart(ids,forms,mode,seed,drill,ruleset);
const start=(ids,forms,mode,seed,drill)=>engineStart(ids,forms,mode,seed,drill,"classic");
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

// v0.4: independent MP, group movement, geometry, discipline and set pieces.
const v4=(drill=0,seed=42)=>engineStart([0,1],undefined,"Local versus",seed,drill,"overhaul");
function place(s,id,x,y){
  const p=s.ps[id],o=activePlayers(s).find(o=>o.id!==id&&o.x===x&&o.y===y);
  if(o)Object.assign(o,{x:p.x,y:p.y});Object.assign(p,{x,y});
}
function check04(s){
  const active=activePlayers(s);
  assert.equal(new Set(active.map(p=>p.x+15*p.y)).size,active.length);
  for(const p of s.ps){
    assert(p.e>=0&&p.e<=100&&p.used<=2);
    assert(Number.isInteger(p.mp)&&p.mp>=0&&p.mp<=mpAllowance(s,p));
    if(p.t!==s.t)assert.equal(p.mp,0);
    if(p.active===false)assert.equal(p.mp,0);
    else assert(p.x>=0&&p.x<15&&p.y>=0&&p.y<9);
  }
  assert(s.cp>=0&&s.cp<=4);assert(s.cp>0||s.pending||finished(s));
  assert(s.ball!=null?isActive(s.ps[s.ball])&&!s.loose:!!s.loose&&!active.some(p=>dist(p,s.loose)===0));
  if(!s.pending&&!finished(s))for(const t of [0,1])assert(isActive(s.ps[keeperId(s,t)]));
}
function seedFor(roll){
  // Any target bucket is reachable by the deterministic PRNG; search only in fixtures.
  for(let n=0;n<500000;n++)if(Math.floor(((Math.imul(n,1664525)+1013904223)>>>0)*100/4294967296)===roll)return n;
  throw Error("No seed");
}
const mv=v4(), initial=structuredClone(mv);
assert(mv.ps.every(p=>p.t!==mv.t?p.mp===0:p.mp===mpAllowance(mv,p)));
const ids=groupIds(mv,"defence"), gp=makeGroupPlan(mv,ids,1,0,2);
assert(gp.moves.length>4);assert.deepEqual(mv,initial);
const malformed={...gp,moves:gp.moves.map((m,i)=>i?m:{...m,x:m.x+2})};
assert.throws(()=>play(mv,malformed));assert.deepEqual(mv,initial);
play(mv,gp);assert.equal(mv.cp,4);assert.equal(mv.seed,initial.seed);
for(const p of mv.ps){const count=gp.moves.filter(m=>m.id===p.id).length;assert.equal(p.mp,initial.ps[p.id].mp-count);assert.equal(p.e,100-count);}
assert.throws(()=>play(mv,gp));check04(mv);
const run=v4(),runner04=run.ps.find(p=>legal(run,p.id).some(a=>a.kind==="Sprint"));
runner04.mp=0;const sprint04=legal(run,runner04.id).find(a=>a.kind==="Sprint");assert(sprint04);play(run,sprint04);assert.equal(runner04.mp,0);assert.equal(runner04.e,94);assert(runner04.sprintUsed);assert(!legal(run,runner04.id).some(a=>a.kind==="Sprint"));
const run2=v4(),r2=run2.ps.find(p=>!isKeeper(run2,p)&&p.id!==run2.ball&&legal(run2,p.id).some(a=>a.kind==="Sprint"));
const prevMP=r2.mp;play(run2,legal(run2,r2.id).find(a=>a.kind==="Sprint"));assert.equal(r2.mp,prevMP);assert(legal(run2,r2.id).some(a=>a.kind==="Reposition"));check04(run2);
// Minimal geometry isolates keeper effects.
const shooter={id:1,t:0,x:12,y:4,e:100,stats:[3,3,3,3,3,3,0,3]},g={id:11,t:1,x:14,y:4,e:100,stats:[3,3,3,3,3,3,3,3]};
const geom={ps:[null,{...shooter},...Array(9).fill(null),g],keepers:[0,11]};
const on=shotPreview(geom,shooter,4);g.y=2;const off04=shotPreview(geom,shooter,4);
assert.deepEqual([on.onTarget,on.chance,on.save,on.miss],[72,49,23,28]);
assert.deepEqual([off04.onTarget,off04.chance,off04.save,off04.miss],[72,72,0,28]);
g.y=4;g.x=13;const advanced=shotPreview(geom,shooter,4);assert(advanced.saveIfOn>on.saveIfOn);
g.y=2;g.x=13;assert(shotPreview(geom,shooter,4).saveIfOn<advanced.saveIfOn);
const mirrorP={...shooter,t:1,x:2,id:12},mirrorG={...g,t:0,x:0,y:4,id:0};
const mirrored={ps:[mirrorG,...Array(11).fill(null),mirrorP],keepers:[0,11]};
assert.equal(shotPreview(mirrored,mirrorP,4).chance,on.chance);
// Make support-free tackle fixture; force outcomes.
const duel=v4(6);place(duel,1,2,4);place(duel,15,0,3);duel.ball=15;duel.ps[1].stats[3]=3;duel.ps[1].stats[4]=4;duel.ps[15].stats[1]=3;
const slide=legal(duel,1).find(a=>a.kind==="Slide tackle");assert(slide);assert.equal(slide.cost,2);assert.equal(slide.preview.penalty,slide.preview.foul);assert(slide.preview.booking>0);
const before=structuredClone(duel);legal(duel,1);assert.deepEqual(duel,before);
const clean=structuredClone(duel);clean.seed=seedFor(slide.chance);play(clean,slide);assert.equal(clean.ball,15);assert.equal(clean.turn,0);assert(clean.ps[1].sprintUsed);assert.equal(clean.ps[1].mp,before.ps[1].mp);
const won=structuredClone(duel);won.seed=seedFor(0);play(won,slide);assert.equal(won.ball,1);assert.equal(won.turn,0);check04(won);
duel.seed=seedFor(99);duel.cp=2;duel.turn=23;duel.ps[1].yellows=1;play(duel,slide);assert.equal(duel.pending.kind,"penalty");assert.equal(duel.pending.team,1);assert.equal(duel.turn,23);assert.equal(duel.ps[1].active,false);assert.throws(()=>play(duel,null));check04(duel);
const penalty=activePlayers(duel).filter(p=>p.t===1).flatMap(p=>legal(duel,p.id))[0];assert(penalty);duel.seed=seedFor(0);const penReplay=JSON.parse(JSON.stringify(duel));play(duel,penalty);play(penReplay,penalty);assert.deepEqual(duel,penReplay);assert.equal(duel.score[1],1);assert.equal(duel.turn,24);assert(duel.half);resume(duel,duel.forms);assert.equal(duel.ps[1].active,false);check04(duel);
// Dismiss a goalkeeper and ensure designation blocks ordinary commands and persists.
const keeperFoul=v4();place(keeperFoul,0,1,4);place(keeperFoul,15,1,3);keeperFoul.ball=15;keeperFoul.ps[0].yellows=1;keeperFoul.ps[0].stats[3]=3;keeperFoul.seed=seedFor(99);
const kT=legal(keeperFoul,0).find(a=>a.kind==="Tackle");assert(kT.preview.booking>0);play(keeperFoul,kT);assert.equal(keeperFoul.pending.kind,"keeper");assert.equal(keeperFoul.ps[0].active,false);
const nomination=legal(keeperFoul,2).find(a=>a.kind==="DesignateKeeper");assert(nomination);play(keeperFoul,nomination);assert.equal(keeperId(keeperFoul,0),2);assert.equal(keeperFoul.ps[2].stats[6],1);assert.equal(keeperFoul.pending.kind,"penalty");check04(keeperFoul);
const ka=legal(keeperFoul,15)[0];play(keeperFoul,ka);check04(keeperFoul);
const cross=v4(5);const crosses=legal(cross,cross.ball).filter(a=>a.kind==="Cross");assert(crosses.length>=3);const ca=crosses[0],cBefore=structuredClone(cross);
assert.equal(ca.preview.outcomes.reduce((n,o)=>n+o.odds,0),100);
assert.throws(()=>play(cross,{...ca,goalY:0}));assert.deepEqual(cross,cBefore);
cross.seed=seedFor(0);play(cross,ca);assert.equal(cross.score[0],1);assert.equal(cross.turn,1);assert.equal(cross.stats[0].crosses,1);assert.equal(cross.stats[0].crossesComplete,1);assert.equal(cross.stats[0].shots,1);assert.equal(cross.ps[ca.to].e,cBefore.ps[ca.to].e-3);check04(cross);
const failedCross=structuredClone(cBefore);failedCross.seed=seedFor(99);play(failedCross,ca);assert.equal(failedCross.stats[0].shots,0);assert.equal(failedCross.ps[ca.to].e,cBefore.ps[ca.to].e);check04(failedCross);
const clearance04=v4(1),cl=legal(clearance04,clearance04.ball).find(a=>a.kind==="Clearance");play(clearance04,cl);assert.equal(clearance04.turn,1);assert.equal(clearance04.ball,null);check04(clearance04);
for(let i=5;i<=7;i++){const practice=v4(i);check04(practice);assert(legal(practice,i===6?1:practice.ball).some(a=>a.kind===({5:"Cross",6:"Slide tackle",7:"Shoot"})[i]));}

const totals={matches:30,goals:0,shots:0,crosses:0,slides:0,fouls:0,yellows:0,reds:0,penalties:0,groupPlans:0,moves:0,abandoned:0};
for(let i=0;i<totals.matches;i++){
  const m=engineStart([i%4,(i+1)%4],[Object.keys(shapes)[i%3],Object.keys(shapes)[(i+1)%3]],["Easy","Standard","Expert"][i%3],i*18571,0,"overhaul");
  let n=0;
  while(!finished(m)){
    if(m.half)resume(m,m.forms);
    const a=choose(m);play(m,a);check04(m);assert(++n<=48*40);
  }
  totals.goals+=m.score[0]+m.score[1];if(m.abandoned)totals.abandoned++;
  for(const stat of m.stats)for(const k of Object.keys(totals))if(k!=="goals"&&k!=="matches"&&k!=="abandoned")totals[k]+=stat[k]??0;
}
console.log("v0.4",totals);

// Same four-cell delivery with defenders beyond the receiver, away from the lane.
for(const loft of [false,true]){
  const opponents=[enemy(11,7,3),enemy(12,7,5)];
  const preview=(markers,passer=p,receiver=q)=>passPreview({ruleset:"overhaul",ps:[passer,receiver,...markers]},passer,receiver,loft);
  const cases=[0,1,2].map(n=>preview(opponents.slice(0,n)));
  assert.deepEqual(cases.map(a=>a.chance),loft?[92,45,14]:[96,53,18]);
  assert.deepEqual(cases.map(a=>a.marking),["Unmarked","Marked","Double marked"]);
  for(const a of cases){
    assert.equal(a.outcomes.reduce((n,o)=>n+o.odds,0),100);
    assert.equal(a.outcomes.at(-1).odds,a.chance);
  }
  assert.equal(preview([{...opponents[0],active:false}]).chance,cases[0].chance);
  assert.equal(preview([enemy(11,6,3)]).chance,cases[1].chance);
  assert(preview([enemy(11,1,4)]).chance<cases[0].chance);
  assert(preview(opponents,p,{...q,stats:[3,5]}).chance>cases[2].chance);
  const blocked=preview([enemy(11,4,4)]);
  assert(loft?blocked.chance===cases[0].chance:blocked.chance<cases[1].chance);
  assert(preview([enemy(11,5,4)]).chance<=cases[1].chance);
}
