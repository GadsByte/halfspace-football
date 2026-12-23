import { shapes, depth, dist, limit, line, rating, revised, canReposition, planStamp } from "./engine.mjs";

export const instructions = {
  advance: {label:"Push up", description:"Advance the lines together while retaining defensive cover.", attack:true},
  wide: {label:"Stretch play", description:"Open wide outlets and maintain central support.", attack:true},
  support: {label:"Offer support", description:"Create short, open passing angles around the ball.", attack:true},
  behind: {label:"Run in behind", description:"Attack available space on the shoulder of defenders.", attack:true},
  overlap: {label:"Overlap", description:"Send wide defenders forward around the midfield and wings.", attack:true},
  hold: {label:"Hold shape", description:"Recover formation spacing and prevent overcommitting.", attack:true},
  press: {label:"High press", description:"Close the carrier and cover nearby passing outlets.", attack:false},
  mid: {label:"Mid block", description:"Protect central midfield and keep the lines compact.", attack:false},
  low: {label:"Low block", description:"Drop toward goal while retaining a central screen.", attack:false},
  compact: {label:"Stay compact", description:"Narrow the gaps between teammates and lines.", attack:false},
  shift: {label:"Shift towards ball", description:"Move the block towards the active flank.", attack:false},
  step: {label:"Step up", description:"Advance the defensive line and compress space ahead.", attack:false},
};
const bound=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
const coords=(x,y,t)=>({x:t?14-x:x,y});
const slot=(s,p)=>shapes[s.forms[p.t]].split(" ")[p.id%11].split("").map(Number);
export const availableInstructions = s => Object.keys(instructions).filter(k=>instructions[k].attack===(s.ps[s.ball]?.t===s.t));
function objective(s,p,q,k){
  const t=p.t, b=s.ps[s.ball]||s.loose, bx=depth(b,t), x=depth(q,t);
  const [sx,sy]=slot(s,p), defenders=s.forms[t]==="5-3-2"?5:4,
    back=p.id%11<=defenders, forward=p.id%11>= (s.forms[t]==="4-3-3"?8:9),
    wide=sy<=2||sy>=6, side=sy<4?-1:1;
  // Formation anchors follow ball progress rather than chasing a fixed starting square.
  const offset=bound(Math.round((bx-6)*0.55),-2,back?4:6);
  let tx=bound(sx+offset,1,13), ty=sy;
  let weight=1.2, support=0, pressing=0;
  const own=s.ps.filter(o=>o.t===t && o.id!==p.id);
  const foes=s.ps.filter(o=>o.t!==t);
  const d=dist(q,b);
  if(k==="advance"){tx=bound(depth(p,t)+1,1,back?Math.max(4,bx-2):Math.min(13,limit(s)));ty=sy;}
  if(k==="wide"){ty=wide?bound(sy+side*2,0,8):sy;tx=bound(tx+Number(!back),1,13);}
  if(k==="support"){
    const nearBall=dist(p,b)<=5;
    if(nearBall && !back){support=2.8;weight=.7;}
    else if(nearBall){support=1.5;}
    tx=back?Math.min(tx,Math.max(2,bx-1)):tx;
  }
  if(k==="behind" && (forward||!back&&wide)){tx=Math.min(13,limit(s),depth(p,t)+1);weight=2.5;ty=sy;}
  if(k==="overlap"){
    if(back&&wide) {tx=Math.min(13,depth(p,t)+1);ty=side<0?0:8;weight=2.8;}
    else if(wide){ty=bound(sy-side,1,7);tx=Math.min(13,tx+1);}
  }
  if(k==="hold"){tx=back?Math.min(tx,Math.max(2,bx-2)):tx;}
  if(k==="press"){
    const pressers=own.concat(p).filter(o=>o.id%11!==0).sort((a,b2)=>dist(a,b)-dist(b2,b)||rating(b2,3)-rating(a,3)||a.id-b2.id).slice(0,3);
    if(pressers.some(o=>o.id===p.id)){pressing=4.5;weight=.4;}
    else {tx=Math.min(tx,Math.max(2,bx-1));ty=bound(sy+Math.sign(b.y-4),0,8);}
  }
  if(k==="mid"){tx=bound(sx+bound(offset,-1,2),1,10);ty=bound(Math.round(4+(sy-4)*.8),1,7);}
  if(k==="low"){tx=bound(sx-2+Math.min(1,offset),1,7);ty=bound(Math.round(4+(sy-4)*.65),1,7);weight=2;}
  if(k==="compact"){tx=bound(sx+Math.min(1,offset),1,10);ty=bound(Math.round(4+(sy-4)*.6),1,7);}
  if(k==="shift"){ty=bound(sy+Math.sign(b.y-4)*2,0,8);tx=Math.min(tx,Math.max(2,bx-1));}
  if(k==="step"){tx=back?Math.min(10,depth(p,t)+1):tx;weight=back?2.6:1.2;}
  let v=-weight*(Math.abs(x-tx)+Math.abs(q.y-ty));
  if(s.ps[s.ball]?.t===t && !back && x>limit(s))v-=5;
  if(support){
    const threats=foes.filter(o=>line(b,q).some(c=>dist(c,o)<=1)).length;
    v-=support*(Math.abs(d-3)+threats*.65);
  }
  if(pressing)v-=pressing*Math.abs(d-1);
  // Two adjacent teammates can support a duel; avoid piling the whole team onto one cell cluster.
  v-=Math.max(0,own.filter(o=>dist(o,q)<=1).length-2)*1.1;
  if(instructions[k].attack) v-=foes.filter(o=>dist(o,q)===1).length*.65;
  if(back && instructions[k].attack && x>=bx && bx>3)v-=3.5;
  return v;
}
export function makePlan(s,k,overrides={}){
  const plan={kind:"TeamPlan", instruction:k,label:instructions[k]?.label??"Team movement",stamp:planStamp(s),moves:[],options:{},invalid:[]};
  if(!revised(s)||!availableInstructions(s).includes(k)||s.half||s.turn>=48)return plan;
  const temp={...s,ps:s.ps.map(p=>({...p}))};
  const forward=["advance","behind","overlap","step","wide"].includes(k);
  const ordered=temp.ps.filter(p=>p.t===s.t&&p.id%11!==0&&p.mp&&p.e>=2&&p.id!==s.ball)
    .sort((a,b)=>(forward?depth(b,s.t)-depth(a,s.t):depth(a,s.t)-depth(b,s.t))||a.id-b.id);
  for(const p of ordered){
    const choices=[];
    for(let y=p.y-1;y<=p.y+1;y++)for(let x=p.x-1;x<=p.x+1;x++)if(canReposition(temp,p,{x,y})) choices.push({x,y});
    plan.options[p.id]=choices;
    let target;
    if(Object.hasOwn(overrides,p.id)){
      const chosen=overrides[p.id];
      if(chosen===null)continue;
      target=choices.find(q=>q.x===chosen.x&&q.y===chosen.y);
      if(!target){plan.invalid.push(p.id);continue;}
    } else {
      const base=objective(temp,p,p,k);
      choices.sort((a,b)=>objective(temp,p,b,k)-objective(temp,p,a,k)||a.y-b.y||depth(a,p.t)-depth(b,p.t));
      if(choices.length&&objective(temp,p,choices[0],k)>base+.25)target=choices[0];
    }
    if(target){
      plan.moves.push({id:p.id,fromX:p.x,fromY:p.y,x:target.x,y:target.y});
      Object.assign(p,{x:target.x,y:target.y,mp:false,e:p.e-2});
    }
  }
  return plan;
}
