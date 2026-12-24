import {
  clubs,
  shapes,
  start,
  resume,
  rating,
  legal,
  play,
  limit,
  depth,
  dist,
  revised,
  sprintRange, overhaul, activePlayers, isKeeper, mpAllowance, moveCost, finished, actingTeam,
} from "./engine.mjs?v=042";
import { choose } from "./ai.mjs?v=042";
import { instructions, availableInstructions, makePlan, makeGroupPlan, groupIds } from "./tactics.mjs?v=042";
const $ = (id) => document.getElementById(id),
  dlg = $("dialog"),
  key = "halfspace-v1";
let s,
  selected,
  kind,
  pick,
  timer,
  paused = false,
  storage = true,
  tactical = null,
  edits = {},
  editPlayer = null,
  group = null, restartPick = null;
const layoutKey = "halfspace-ui-v1";
const phoneMedia = matchMedia("(max-width: 700px), (pointer: coarse) and (max-width: 1100px)");
const portraitMedia = matchMedia("(orientation: portrait)");
let layoutPreference = "auto", pitchPreference = "fit", mobile = false, portrait = false, mobilePage = null, mobileSpecialStamp = "", renderedSheet = null;
try { const saved = localStorage.getItem(layoutKey); if (["auto","mobile","desktop"].includes(saved)) layoutPreference = saved; if(localStorage.getItem("halfspace-pitch-v1")==="large")pitchPreference="large"; } catch {}
function syncLayout() {
  mobile = layoutPreference === "mobile" || (layoutPreference === "auto" && phoneMedia.matches);
  portrait = mobile && portraitMedia.matches;
  document.body.classList.toggle("mobile-ui", mobile);
  document.body.classList.toggle("portrait-pitch", portrait);
  document.body.classList.toggle("large-pitch", mobile&&pitchPreference==="large");
  $("mobile-dock").hidden = !mobile;
  $("layout-option").setAttribute("aria-label", "Interface layout: " + layoutPreference + " (" + (mobile ? "mobile" : "desktop") + ")");
}
function layoutMenu() {
  modal('<h2>Interface layout</h2><p>Change the layout at any time without restarting your match.</p>'+
    [["auto","Auto · follow device"],["mobile","Mobile · touch controls"],["desktop","Desktop · original layout"]].map(([v,label])=>button(label,"ui-"+v,"wide "+(layoutPreference===v?"active":""))).join("")+'<hr><h3>Mobile pitch size</h3><p>Fit shows the full pitch. Larger uses bigger squares with scrolling on short displays.</p>'+[["fit","Fit to screen"],["large","Larger pitch"]].map(([v,label])=>button(label,"pitch-size-"+v,"wide "+(pitchPreference===v?"active":""))).join(""));
}
const goalLabel = y => (portrait ? ["Left","Centre","Right"] : ["Top","Centre","Bottom"])[y-3];
const sheetTitle = {commands:"Player commands",players:"Select player",targets:"Choose target",team:"Team movement",review:"Review action"};
function openSheet(page) { mobilePage = page; render(); }
function sheetHeader(page) {
  return '<div class="sheet-top"><b>'+ (sheetTitle[page] || "Match controls") +'</b>'+button("View pitch","mobile-pitch","sheet-close")+'</div>';
}
function mobilePlayerList() {
  const list = activePlayers(s).filter(p=>group ? p.t===s.t&&!isKeeper(s,p) : p.t===actingTeam(s));
  const team = actingTeam(s);
  return '<p class="hint">'+(group?"Tap players to add or remove them from the group.":club(team)+" · select a player to view commands and attributes.")+'</p><div class="mobile-player-list">'+list.map(p=>{
    const selectedNow = group ? group.ids.has(p.id) : p.id===selected;
    return '<button data-do="mobile-player-'+p.id+'" class="mobile-player '+(selectedNow?"active":"")+'" aria-pressed="'+selectedNow+'"><span class="mobile-shirt '+(p.t?"away":"")+'">'+shirt(p)+'</span><span class="mobile-player-name"><b>'+p.name+(p.id===s.ball?" · ⚽":"")+'</b><small>'+(isKeeper(s,p)?"Keeper":p.role)+(p.yellows?" · Booked":"")+'</small></span><span class="mobile-player-meters"><b>'+p.e+'%</b><small>'+(revised(s)&&!isKeeper(s,p)?Number(p.mp||0)+" MP":p.used+"/2 actions")+'</small></span></button>';
  }).join("")+'</div>'+(group?button("Group controls","mobile-team","wide primary"):"");
}
function screenDirection(dx,dy) { return portrait ? [dy,-dx] : [dx,dy]; }
function destinationName(a,p) {
  const q=activePlayers(s).find(q=>q.x===a.x&&q.y===a.y);
  if(q) return "#"+shirt(q)+" "+q.name+(q.t!==p.t?" · Opponent":"");
  const [dx,dy]=screenDirection(a.x-p.x,a.y-p.y);
  const moves=[dy?(dy<0?"↑ ":"↓ ")+Math.abs(dy):"",dx?(dx<0?"← ":"→ ")+Math.abs(dx):""].filter(Boolean).join(" · ");
  return (moves||"Selected square")+" · ("+(a.x+1)+","+(a.y+1)+")";
}
function targetRisk(a) {
  const pr=a.preview; if(!pr)return "";
  if(pr.threats){
    const lane=a.kind==="Loft"?"Loft":pr.threats.some(o=>o.direct)?"Blocked lane":pr.threats.length?"Contested lane":"Clear lane";
    return [pr.marking,lane].filter(Boolean).join(" · ");
  }
  if(pr.type==="tackle")return pr.penalty?"Penalty risk "+pr.penalty+"%":pr.foul?"Foul risk "+pr.foul+"%":"";
  if(pr.type==="cross")return "Delivery "+pr.delivery+"%";
  return "";
}
function mobileTargets(targets,p) {
  const distinct = new Map();
  for(const a of targets) {
    const key=a.x+","+a.y;
    if(!distinct.has(key)||distinct.get(key).chance<a.chance)distinct.set(key,a);
  }
  return '<p class="hint">'+kind+' · select a highlighted square on the pitch or choose below.</p><div class="mobile-target-list">'+[...distinct.values()].sort((a,b)=>b.chance-a.chance||dist(a,p)-dist(b,p)||a.y-b.y||a.x-b.x).map(a=>button('<span>'+destinationName(a,p)+(targetRisk(a)?'<small>'+targetRisk(a)+'</small>':"")+'</span><b>'+(a.chance<100?a.chance+"%":a.mp? a.mp+" MP":a.cost+" CP")+'</b>',"mobile-target-"+(a.x+15*a.y),"mobile-target "+(pick?.x===a.x&&pick?.y===a.y?"active":""))).join("")+'</div>'+button("Cancel action","cancel","wide");
}
function mobileDock(p,mp,over,auto,plan,unitPlan){
  if(!mobile)return;
  const target = pick && activePlayers(s).find(q=>q.x===pick.x&&q.y===pick.y);
  const choice = pick ? (kind==="Shoot" ? goalLabel(pick.y) : target ? "#"+shirt(target)+" "+target.name : destinationName(pick,p).split(" · (")[0]) : "choose target";
  let status=over?"Full time":s.half?"Half-time":s.pending?(s.pending.kind==="penalty"?"Penalty awarded":"Choose replacement keeper"):auto?(paused?"Computer paused":"Computer playing…"):group?group.ids.size+" players selected":plan?"Team instructions":kind?kind+" · "+choice:"#"+shirt(p)+" "+p.name+(p.id===s.ball?" · ⚽":"");
  const info='<div class="dock-info"><b>'+(pick?.preview?.marking?pick.preview.marking+" · ":"")+status+'</b><span>'+s.cp+' CP'+(revised(s)?' · '+mp+' MP':'')+'</span></div>';
  let controls="";
  if(over||s.half||s.pending&&!auto)controls=button("Match controls","mobile-commands","primary");
  else if(auto) controls=button(paused?"Continue":"Pause","pause","dark")+button("Match stats","report");
  else if(group) controls=button("Players","mobile-players")+button("Group controls","mobile-team")+ (unitPlan?.moves.length?button("Confirm "+unitPlan.moves.length+" tiles","group-confirm","primary"):button("Exit group","group-close","dark"));
  else if(plan) controls=button("Team controls","mobile-team")+button("Cancel","plan-cancel")+ (plan.moves.length&&!plan.invalid.length?button("Confirm plan","plan-confirm","primary"):button("View pitch","mobile-pitch"));
  else if(pick) controls=button(kind==="Shoot"?"Aim":"Targets",kind==="Shoot"?"mobile-commands":"mobile-targets")+button("Details","mobile-review")+button("Confirm · "+pick.chance+"%","confirm","primary");
  else if(kind) controls=button(kind==="Shoot"?"Aim at goal":"Targets",kind==="Shoot"?"mobile-commands":"mobile-targets","primary")+button("Commands","mobile-commands")+button("Cancel","cancel");
  else controls=button("Players","mobile-players")+button("Commands","mobile-commands","primary")+(revised(s)?button("Team","mobile-team"):"")+button("End turn","mobile-end","dark");
  $("mobile-dock").innerHTML=info+'<div class="dock-actions">'+controls+'</div>';
}
const modes = ["Standard", "Easy", "Expert", "Local versus"];
const drills = [
  "Full match",
  "Build from the back",
  "Press the defender",
  "One on one",
  "Protect a lead",
  "Cross from the flank (v0.4)",
  "Slide tackle in the box (v0.4)",
  "Exposed goalkeeper (v0.4)",
];
const hint = [
  "",
  "Find a short pass out of defence.",
  "Select the forward beside the ball and tackle.",
  "Choose Shoot and compare all three targets.",
  "Two rounds left. Stop the central attack.",
  "Select the wide player, cross to a teammate in the box and aim the first-time shot.",
  "Select the defender two cells from the carrier and compare slide-tackle risk.",
  "Select the striker, then compare all three shot targets.",
];
const forms = Object.keys(shapes),
  defaultShape = [0, 2, 1, 0];
const club = (t) => clubs[s.ids[t]],
  short = (t) => club(t).slice(0, 3).toUpperCase();
const cpu = () => s.mode !== "Local versus" && actingTeam(s) === 1;
const button = (text, action, style = "") =>
  '<button class="' +
  style +
  '" data-do="' +
  action +
  '">' +
  text +
  "</button>";
const select = (id, list, index, label) =>
  '<select aria-label="' +
  label +
  '" id="' +
  id +
  '">' +
  list
    .map(
      (v, i) =>
        '<option value="' +
        i +
        '" ' +
        (index === i ? "selected" : "") +
        ">" +
        v +
        "</option>",
    )
    .join("") +
  "</select>";
const shirt = (p) => (p.id % 11) + 1;
function modal(html, lock = false) {
  clearTimeout(timer);
  dlg.innerHTML = html + (lock ? "" : button("Back to match", "close", "wide"));
  dlg.oncancel = (e) => {
    e.preventDefault();
    if (!lock) close();
  };
  if (!dlg.open) dlg.showModal();
}
function close() {
  dlg.close();
  render();
}
function setup() {
  let html = "<small>Halfspace Football</small><h2>New match</h2>";
  for (let t of [0, 1])
    html +=
      "<label>" +
      (t ? "Away · gold" : "Home · violet") +
      '</label><div class="row">' +
      select("club" + t, clubs, s.ids[t], "Club " + t) +
      select("form" + t, forms, forms.indexOf(s.forms[t]), "Shape " + t) +
      "</div>";
  modal(
    html +
      "<label>Opponent</label>" +
      select("mode", modes, modes.indexOf(s.mode), "Opponent") +
      "<label>Ruleset</label>" +
      select("ruleset", ["v0.4 · Match engine overhaul", "v0.3 · Tactical movement", "Classic · original rules"], 0, "Ruleset") +
      "<label>Starting position</label>" +
      select("drill", drills, s.drill, "Practice") +
      "<p>Starting replaces this browser’s saved match. You control violet against the computer.</p>" +
      button("Kick off →", "start", "wide primary"),
  );
  for (let t of [0, 1])
    $("club" + t).onchange = () =>
      ($("form" + t).value = defaultShape[$("club" + t).value]);
}
function reset() {
  kind = pick = tactical = editPlayer = group = restartPick = null;
  edits = {};
  const b = s.ps[s.ball] || s.loose;
  selected = activePlayers(s)
    .filter((p) => p.t === actingTeam(s))
    .sort((a, c) => dist(a, b) - dist(c, b))[0]?.id ?? 0;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    storage = false;
  }
}
function act(a) {
  const turn = s.turn, previousGroup=group;
  try { play(s,a); } catch(error){ $("feed").textContent=error.message;return; }
  save();
  reset();
  mobilePage=null;
  if(a?.kind==="GroupPlan"&&previousGroup&&s.turn===turn)group={...previousGroup,dx:null,dy:null,overrides:{}};
  if (s.turn !== turn && s.mode === "Local versus" && !s.half && !finished(s)) {
    modal(
      "<small>Hand over</small><h2>" +
        club(s.t) +
        "</h2><p>" +
        (s.log[0]?.msg || "Next turn") +
        "</p>" +
        button("Ready →", "close", "wide primary"),
      true,
    );
  }
  render();
}
function report() {
  const [a, b] = s.stats;
  let html =
    "<small>" +
    club(0) +
    " / " +
    club(1) +
    "</small><h2>" +
    s.score.join(" – ") +
    "</h2>";
  for (const [label, fn] of [
    ["Shots", (m) => m.shots],
    ["Expected goals", (m) => m.xG.toFixed(2)],
    ["Passes", (m) => m.complete + "/" + m.passes],
    ["Tackles", (m) => m.won + "/" + m.tackles],
    ["Interceptions", (m) => m.interceptions],
    ...(revised(s) ? [["Repositions",(m)=>m.moves??0],["Sprints",(m)=>m.sprints??0],["Clearances",(m)=>m.clearances??0],["Failed receptions",(m)=>m.receptionsFailed??0]] : []),
    ...(overhaul(s)?[["Slides",(m)=>(m.slidesWon??0)+"/"+(m.slides??0)],["Fouls",m=>m.fouls??0],["Yellow / red",m=>(m.yellows??0)+"/"+(m.reds??0)],["Crosses",m=>(m.crossesComplete??0)+"/"+(m.crosses??0)],["Cross xG",m=>(m.crossXG??0).toFixed(2)],["Saves",m=>m.saves??0],["Penalties",m=>(m.penaltiesScored??0)+"/"+(m.penalties??0)],["Group plans",m=>m.groupPlans??0]]:[]),
    ["Turns in possession", (m) => m.possession],
    [
      "Mean energy",
      (m) =>
        Math.round(
          s.ps.filter((p) => s.stats[p.t] === m).reduce((n, p) => n + p.e, 0) /
            11,
        ),
    ],
  ]) {
    html +=
      '<p class="row"><b>' +
      fn(a) +
      "</b>" +
      label +
      "<b>" +
      fn(b) +
      "</b></p>";
  }
  modal(
    html +
      "<hr><h3>Match log</h3>" +
      s.log
        .map(
          (e) =>
            "<p>R" +
            (1 + (e.turn >> 1)) +
            " · " +
            short(e.t) +
            " · " +
            e.msg +
            "</p>",
        )
        .join(""),
  );
}
function render() {
  clearTimeout(timer);
  const over = finished(s),
    b = s.ps[s.ball],
    p = s.ps[selected],
    auto = cpu() && !over && !s.half;
  const team = (t) =>
    '<div class="team"><div>' +
    club(t) +
    "<small>" +
    s.forms[t] +
    " &nbsp; " +
    (t
      ? (s.mode === "Local versus" ? "Player 2" : "CPU") + (portrait?" ↓":" ←")
      : "Player 1 "+(portrait?"↑":"→")) +
    '</small></div><div class="shield ' +
    (t ? "away" : "") +
    '">' +
    short(t) +
    "</div></div>";
  const seconds = (s.turn >> 1) * 225;
  $("score").innerHTML =
    team(0) +
    '<div class="clock">' +
    s.score.join(" – ") +
    "<small>" +
    Math.floor(seconds / 60) +
    ":" +
    String(seconds % 60).padStart(2, "0") +
    "</small></div>" +
    team(1);
  $("status").textContent = over
    ? "Full time"
    : s.half
      ? "Half-time"
      : short(actingTeam(s)) + (s.pending?(s.pending.kind==="penalty"?" · Penalty":" · Choose keeper"):(auto?" · Computer":" · Your turn"));
  $("round").textContent = (overhaul(s)?"v0.4":revised(s)?"v0.3":"Classic")+" · Round " + Math.min(24, 1 + (s.turn >> 1)) + " / 24";
  const actions = auto || s.pending || group ? [] : legal(s, selected),
    targets = actions.filter((a) => a.kind === kind);
  const passing = ["Pass", "Loft"].includes(kind);
  const plan = revised(s) && tactical && !auto && !s.half && !over && !s.pending ? makePlan(s,tactical,edits) : null;
  const unitPlan=group&&group.dx!=null&&!auto&&!s.pending&&!over?makeGroupPlan(s,[...group.ids],group.dx,group.dy,group.distance,group.overrides):null;
  const displayPlan=unitPlan||plan;
  const editTargets = editPlayer!=null ? plan?.options[editPlayer] || [] : [];
  const mp = activePlayers(s).filter(o=>o.t===s.t).reduce((n,o)=>n+Number(o.mp||0),0), maxMP=activePlayers(s).filter(o=>o.t===s.t).reduce((n,o)=>n+mpAllowance(s,o),0);
  const risk = a=>{
    const pr=a.preview, markers=pr?.markers?.length??0;
    if(markers>=2||pr?.threats?.some(o=>o.direct))return "blocked";
    return markers||pr?.threats?.length?"contested":"clear";
  };
  const riskColor = a=>({blocked:"#ff9999",contested:"#ffd66e",clear:"#c4fa54"})[risk(a)];
  const edge = (limit(s) + 0.5) * 100;
  let lines = passing || kind==="Cross"
    ? '<path d="M' +
      (s.t ? 1500 - edge : edge) +
      ' 0v900" stroke="#ffab84" stroke-dasharray="12 8" stroke-width="6"/>'
    : "";
  if (pick?.preview && kind==="Pass") {
    for(const c of pick.preview.lane){
      const blockers=pick.preview.threats.filter(o=>o.cells.some(q=>dist(q,c)===0));
      const fill=blockers.some(o=>o.direct && dist(s.ps[o.id],c)===0)?"#ff7777":blockers.length?"#ffd66e":"#b5ff93";
      lines+='<rect x="'+(c.x*100+4)+'" y="'+(c.y*100+4)+'" width="92" height="92" rx="9" fill="'+fill+'" fill-opacity=".22" stroke="'+fill+'" stroke-width="3" stroke-dasharray="6 4"/>';
    }
  }
  if (displayPlan) for (const move of displayPlan.moves) {
    const x1=move.fromX*100+50,y1=move.fromY*100+50,x2=move.x*100+50,y2=move.y*100+50;
    const angle=Math.atan2(y2-y1,x2-x1), ux=Math.cos(angle),uy=Math.sin(angle);
    lines+='<circle cx="'+x2+'" cy="'+y2+'" r="36" fill="#c4fa54" fill-opacity=".17" stroke="#c4fa54" stroke-width="4" stroke-dasharray="7 5"/><path d="M'+(x1+ux*30)+' '+(y1+uy*30)+'L'+(x2-ux*20)+' '+(y2-uy*20)+'" stroke="#c4fa54" stroke-width="7" marker-end="url(#arrow)"/>';
  }
  if(pick?.kind==="Slide tackle"){
    const path=[p,...pick.path,s.ps[s.ball]];
    lines+='<polyline points="'+path.map(q=>(q.x*100+50)+","+(q.y*100+50)).join(" ")+'" fill="none" stroke="#ffbd73" stroke-width="9" stroke-dasharray="16 8" marker-end="url(#arrow)"/>';
  } else if(pick?.kind==="Cross"){
    const q=s.ps[pick.to], gx=s.t?-50:1550;
    lines+='<line x1="'+(p.x*100+50)+'" y1="'+(p.y*100+50)+'" x2="'+(q.x*100+50)+'" y2="'+(q.y*100+50)+'" stroke="#ffd66e" stroke-width="8" stroke-dasharray="15 9"/><line x1="'+(q.x*100+50)+'" y1="'+(q.y*100+50)+'" x2="'+gx+'" y2="'+(pick.goalY*100+50)+'" stroke="#c4fa54" stroke-width="8" stroke-dasharray="10 6"/>';
  } else if (pick)
    lines +=
      '<line x1="' +
      (p.x * 100 + 50) +
      '" y1="' +
      (p.y * 100 + 50) +
      '" x2="' +
      (pick.x * 100 + 50) +
      '" y2="' +
      (pick.y * 100 + 50) +
      '" stroke="'+ (passing && pick.preview ? riskColor(pick) : "#daff60") + '" stroke-width="9" stroke-dasharray="18 9"/>';
  $("lines").innerHTML = lines;
  $("pitch").innerHTML = Array.from({ length: 135 }, (_, i) => {
    const x = i % 15,
      y = Math.floor(i / 15),
      q = activePlayers(s).find((o) => o.x === x && o.y === y);
    const target = targets.filter((a) => a.x === x && a.y === y).sort((a,b)=>b.chance-a.chance)[0];
    const editTarget=editTargets.some(a=>a.x===x&&a.y===y);
    const ghost=displayPlan?.moves.filter(a=>a.x===x&&a.y===y).find(a=>displayPlan.moves.filter(m=>m.id===a.id).at(-1)===a);
    const threat=pick?.preview?.threats?.find(o=>q?.id===o.id);
    const markingPlayer=pick?.preview?.markers?.includes(q?.id);
    const passClass=target&&passing&&target.preview ? " risk-"+risk(target) : "";
    const ball = q ? q === b : !b && !dist(s.loose, { x, y });
    const name =
      (q ? short(q.t) + " " + q.name : "Cell " + (x + 1) + "," + (y + 1)) +
      (ball ? " · ball" : "") + (q?.yellows?" · Yellow card":"") + (q&&group?.ids.has(q.id)?" · Group selected":"") +
      (target ? " " + kind + " " + target.chance + "% "+targetRisk(target) : "")+(markingPlayer?" · Marking receiver":"") + (editTarget?" · legal plan destination":"")+(threat?" · "+(threat.direct?"Direct blocker":"Nearby interceptor"):"");
    return (
      '<button title="' +
      name +
      '" aria-label="' +
      name +
      '" tabindex="' +
      (q || target || editTarget ? 0 : -1) +
      '" style="--pitch-x:'+(x+1)+';--pitch-y:'+(y+1)+';--portrait-row:'+(15-x)+'" data-do="cell' +
      i +
      '" class="cell ' +
      (!q ? "empty " : q === p&&!group ? "chosen " : "")+(q&&group?.ids.has(q.id)?" group-chosen ":"") +
      (target ? "target" : "") + passClass + (editTarget?" edit-target":"")+(ghost?" ghost-cell":"")+(markingPlayer?" blocker":threat?(threat.direct?" blocker":" nearby-threat"):"") + (q && editPlayer===q.id?" edit-player":"") +
      '">' +
      (q
        ? '<span class="token ' +
          (q.t ? "away" : "") +
          '">' +
          shirt(q) +
          "</span>"+(q.yellows?'<span class="card-mark" title="Booked"></span>':"")
        : "") +
      (ball ? '<span class="ball"></span>' : "") +
      (revised(s)&&q?.t===s.t&&q.mp&&q.id!==s.ball?'<span class="mp-dot" title="Movement available">'+(overhaul(s)?q.mp:"")+'</span>':"")+
      ((passing||kind==="Cross"||kind==="Slide tackle")&&target?.preview?'<span class="odds-tag">'+target.chance+'%</span>':"")+
      (ghost?'<span class="ghost-number">'+shirt(s.ps[ghost.id])+'</span>':"")+
      "</button>"
    );
  }).join("");
  $("feed").textContent =
    (storage ? "" : "Saving unavailable · ") +
    (s.log.length
      ? short(s.log[0].t) + " · " + s.log[0].msg
      : hint[s.drill] || "Kick-off · Select a player to begin");
  let html =
    '<div class="row"><small>Command points</small><div>' +
    Array.from(
      { length: 4 },
      (_, i) => '<span class="pip ' + (i >= s.cp ? "spent" : "") + '"></span>',
    ).join("") +
    "</div></div>"+(revised(s)?'<div class="row movement-row"><small>Team movement</small><b>'+mp+'/'+maxMP+' MP</b></div><small>'+(overhaul(s)?"2–3 MP by stamina · 1 energy/tile":"One move per outfielder")+" · 0 CP</small>":"")+"<hr>";
  html +=
    "<small>" +
    short(p.t) +
    " / " +
    (isKeeper(s,p)?"Keeper":p.role) + (p.yellows?" · Booked":"") +
    "</small><h2>#" +
    shirt(p) +
    " " +
    p.name +
    '</h2><div class="row"><small>Energy ' +
    p.e +
    "%</small><small>" +
    p.used +
    '/2 '+(revised(s)?"CP actions":"actions")+'</small></div><div class="attrs">' +
    [["PAS",0,"Passing"],["CON",1,"Control"],["FIN",2,"Finishing"],["TCK",3,"Tackling"],...(revised(s)?[["INT",7,"Interceptions"]]:[]),["PAC",4,"Pace"],["STA",5,"Stamina"],...(isKeeper(s,p)?[["HAN",6,"Keeper handling"]]:[])]
      .map(([v,i,label])=>'<b title="'+label+'"><small>'+v+'</small>'+rating(p,i)+'</b>')
      .join("") +
    "</div>";
  if(!revised(s)&&!over&&!s.half) html+='<p class="hint">Classic rules. Choose New match to play the tactical movement update.</p>';
  if(revised(s)&&!over&&!s.half) html+='<div class="player-move"><small>'+ (isKeeper(s,p)?"Keeper · CP movement":p.t!==s.t?"Opponent":p.mp?(p.id===s.ball?"MP ready when off ball":Number(p.mp)+" MP available"):"MP spent")+'</small><small>Sprint: '+(sprintRange(p)<=1?"Pace too low":p.id===s.ball?"Off ball only":overhaul(s)&&p.sprintUsed?"Sprint used":!overhaul(s)&&!isKeeper(s,p)&&!p.mp?"MP spent":p.e<6?"Low energy":s.cp<2?"Needs 2 CP":p.used>=2?"Action limit":sprintRange(p)+" cells")+'</small></div>';
  const playerInfo = html;
  let teamHtml="", actionHtml="", reviewHtml="", extraHtml="";
  if (over) {
    html =
      "<small>Full time</small><h2>" +
      (s.abandoned?club(s.abandoned.winner)+" win · Abandoned":s.score[0] === s.score[1]
        ? "Draw"
        : club(Number(s.score[1] > s.score[0])) + " win") +
      "</h2>" +
      button("Match report", "report", "wide dark") +
      button("Rematch", "again", "wide primary") +
      button("New match", "setup", "wide");
  } else if (s.half) {
    html =
      "<small>Half-time</small><h2>Adjust shape</h2>" +
      s.forms
        .map(
          (f, t) =>
            "<label>" +
            club(t) +
            "</label>" +
            select("half" + t, forms, forms.indexOf(f), "Formation " + t),
        )
        .join("") +
      button("Second half →", "resume", "wide primary");
  } else if (auto) {
    html +=
      "<p>" +
      (paused ? "Computer paused" : "Computer playing…") +
      "</p>" +
      button(paused ? "Continue" : "Pause", "pause", "wide");
    if (!paused && !dlg.open) timer = setTimeout(() => act(choose(s)), 380);
  } else if(s.pending){
    html=restartPanel();
  } else {
    html="";
    if(overhaul(s)){
      html+=group?groupPanel(unitPlan):button("Group move","group-open","wide dark");
    }
    if(revised(s)&&!group) {
      html+='<div class="team-instructions"><details '+(plan?'open':'')+'><summary>Team instructions <span>'+mp+' MP</span></summary><div class="actions tactics">'+availableInstructions(s).map(k=>button(instructions[k].label,"plan-"+k,tactical===k?"active":"")).join("")+'</div>';
      if(plan){
        html+='<p class="hint">'+instructions[tactical].description+'</p><div class="plan-summary"><b>'+plan.moves.length+' players moving</b><small>0 CP · '+plan.moves.length+' MP · '+moveCost(s)+' energy each</small></div>';
        if(plan.invalid.length)html+='<p class="warning">A prior edit blocked another move. Adjust the highlighted players or reset the plan.</p>';
        html+='<div class="plan-list">'+Object.keys(plan.options).map(id=>{
          const player=s.ps[id],move=plan.moves.find(m=>m.id===+id),excluded=Object.hasOwn(edits,id)&&edits[id]===null;
          return '<div class="plan-row"><button class="plan-player '+(editPlayer===+id?'active':'')+'" data-do="edit-'+id+'">#'+shirt(player)+' '+player.name+'<small>'+(move?'→ '+(move.x+1)+','+(move.y+1):'Hold')+(plan.invalid.includes(+id)?' · Invalid':'')+'</small></button>'+button(excluded?'Restore':move?'Hold':'Auto','hold-'+id,'plan-toggle')+'</div>';
        }).join("")+'</div><p class="hint">'+(editPlayer!=null?'Tap a highlighted cell to edit #'+shirt(s.ps[editPlayer])+'.':'Select a player in the plan to edit their destination.')+'</p>';
        if(plan.moves.length&&!plan.invalid.length)html+=button("Confirm team movement","plan-confirm","wide primary");
        html+=button("Reset plan","plan-reset","wide")+button("Cancel plan","plan-cancel","wide");
      }
      html+='</details></div>';
    }
    teamHtml=html; html="";
    if(!plan&&!group) html +=
      '<div class="actions">' +
      [...new Set(actions.map((a) => a.kind))]
        .map((k) =>
          button(
            k + " · " + (k==="Reposition"?"1 MP":actions.find((a) => a.kind === k).cost+" CP"),
            k,
            k === kind ? "active" : "",
          ),
        )
        .join("") +
      "</div>";
    actionHtml=html; html="";
    if (!plan && !group && kind === "Shoot")
      html +=
        '<p class="hint">Aim at goal</p><div class="actions">' +
        targets
          .map((a) =>
            button(
              goalLabel(a.y) + " " + a.chance + "%",
              "aim" + a.y,
              pick?.y === a.y ? "active" : "",
            ),
          )
          .join("") +
        "</div>";
    if(!plan&&!group&&kind==="Cross"&&pick){
      html+='<p class="hint">Choose first-time shot target</p><div class="actions">'+targets.filter(a=>a.to===pick.to).map(a=>button(goalLabel(a.goalY)+" "+a.chance+"%","crossaim"+a.goalY,pick.goalY===a.goalY?"active":"")).join("")+'</div>';
    }
    if (!plan && !group && pick)
      html +=
        '<p class="hint">' +
        pick.cost +
        " CP"+(pick.mp?" · "+pick.mp+" MP":"")+" · −" +
        pick.energy +
        " energy<br>" +
        pick.why +
        "</p>" +
        (pick.preview ? actionDetails(pick) : "") +
        (revised(s)&&mp>0&&(pick.cost===s.cp||kind==="Shoot"||kind==="Clearance"||kind==="Cross")?'<p class="warning">This action ends the turn. Unused movement expires.</p>':"") +
        button(
          "Confirm " + kind.toLowerCase() + " · " + pick.chance + "%",
          "confirm",
          "wide primary",
        );
    else if(!plan&&!group)
      html +=
        '<p class="hint">' +
        (!actions.length
          ? "Choose another player."
          : kind
            ? kind === "Shoot"
              ? "Choose a target above."
              : "Pick a highlighted square." +
                (passing ? " Dashed line marks offside." : "")
            : "Choose an action or another player.") +
        "</p>";
    if (!plan && !group && kind) html += button("Cancel", "cancel", "wide");
    reviewHtml=html;
    extraHtml=button("End turn →", mobile?"mobile-end":"end", "wide dark")+(mobile?button("Match stats & log","report","wide"):"");
    html=playerInfo+teamHtml+actionHtml+reviewHtml+extraHtml;
  }
  if (s.drill&&!s.pending) html += button("Reset practice", "again", "wide");
  const special=over||s.half||auto||!!s.pending;
  if(mobile) {
    if(special&&mobilePage && mobilePage!=="commands")mobilePage="commands";
    const stamp=(s.pending&&!auto||over||s.half)?s.turn+":"+(s.pending?.kind??(over?"over":"half")):"";
    if(stamp&&stamp!==mobileSpecialStamp)mobilePage="commands";
    mobileSpecialStamp=stamp;
    let content=html;
    if(!special){
      if(mobilePage==="players")content=mobilePlayerList();
      else if(mobilePage==="targets"&&kind&&kind!=="Shoot")content=mobileTargets(targets,p);
      else if(mobilePage==="team"||group||plan)content=teamHtml+extraHtml;
      else if(mobilePage==="review"&&pick)content=reviewHtml;
      else content='<details class="mobile-attributes"><summary>#'+shirt(p)+' '+p.name+' · '+p.role+' · '+p.e+'%</summary>'+playerInfo+'</details>'+ actionHtml + reviewHtml + (revised(s)?button("Team movement & tactics","mobile-team","wide dark"):"")+extraHtml+(s.drill?button("Reset practice","again","wide"):"");
    }
    $("panel").innerHTML=sheetHeader(mobilePage)+ '<div class="sheet-body">'+content+'</div>';
    $("panel").classList.toggle("sheet-open",!!mobilePage);
    $("panel").inert=!mobilePage;
    if(renderedSheet!==mobilePage){$("panel").scrollTop=0;renderedSheet=mobilePage;}
    mobileDock(p,mp,over,auto,plan,unitPlan);
  }else{
    $("panel").classList.remove("sheet-open"); $("panel").inert=false; $("panel").innerHTML=html;
  }
}
function restartPanel(){
  const penalty=s.pending.kind==="penalty", opts=activePlayers(s).filter(p=>p.t===s.pending.team).flatMap(p=>legal(s,p.id));
  let html='<div class="restart-panel"><small>'+club(s.pending.team)+'</small><h2>'+(penalty?"Penalty awarded":"Emergency goalkeeper")+'</h2><p class="hint">'+(penalty?"Choose a taker. The kick costs no CP; the interrupted turn ends afterwards.":"Choose an active player to replace the dismissed goalkeeper (HAN 1).")+'</p><div class="restart-list">';
  for(const a of opts.sort((a,b)=>b.chance-a.chance||a.id-b.id))html+=button("#"+shirt(s.ps[a.id])+" "+s.ps[a.id].name+(penalty?" · "+a.chance+"%":""),"restart-"+a.id,restartPick?.id===a.id?"active":"");
  html+='</div>';
  if(restartPick){
    if(penalty)html+=actionDetails(restartPick);
    html+=button(penalty?"Take penalty":"Confirm goalkeeper","restart-confirm","wide primary");
  }
  return html+"</div>";
}
function groupPanel(plan){
  let html='<div class="group-panel"><div class="row"><b>Group movement</b>'+button("Close","group-close")+'</div><p class="hint">'+(mobile?"Choose a line or use Players to select individuals.":"Drag a box on desktop or tap players. Choose a line or select individual players.")+'</p>'+(mobile?button("Choose individual players","mobile-players","wide"):"")+'<div class="actions group-lines">'+["defence","midfield","attack","all"].map(k=>button(k[0].toUpperCase()+k.slice(1),"group-line-"+k)).join("")+button("Clear","group-clear")+'</div><div class="row"><small>'+group.ids.size+' selected</small><b>0 CP</b></div><div class="group-controls"><div class="direction-grid">';
  for(let sy=-1;sy<=1;sy++)for(let sx=-1;sx<=1;sx++){
    const dx=portrait?-sy:sx,dy=portrait?sx:sy;
    if(!sx&&!sy){html+='<span class="direction-centre">DIR</span>';continue;}
    const arrow='<span aria-hidden="true" class="direction-arrow" style="--arrow-rotation:'+(Math.atan2(sx,-sy)*180/Math.PI)+'deg">↑</span>';
    html+='<button aria-label="Move '+(sy<0?"up ":sy>0?"down ":"")+(sx<0?"left":sx>0?"right":"")+'" data-do="group-dir-'+(dx+1)+(dy+1)+'" class="'+(group.dx===dx&&group.dy===dy?"active":"")+'">'+arrow+'</button>';
  }
  html+='</div><div class="group-distance"><small>Cells</small><div class="actions">'+[1,2,3].map(n=>button(n,"group-dist-"+n,group.distance===n?"active":"")).join("")+'</div></div></div>';
  if(plan){
    const movers=plan.results.filter(a=>a.steps>0).length;
    html+='<div class="plan-summary"><b>'+movers+' moving · '+plan.moves.length+' tiles</b><small>Uses '+plan.moves.length+' total MP / energy</small></div><div class="plan-list">';
    for(const v of plan.results){
      const q=s.ps[v.id];html+='<div class="plan-row"><span class="group-result">#'+shirt(q)+' '+q.name+'<small>'+v.steps+' tile'+(v.steps===1?"":"s")+' · '+v.reason+' · '+Number(v.mp)+' MP left</small></span>'+button("−1","group-less-"+v.id,"plan-toggle")+button(Object.hasOwn(group.overrides,v.id)?"Restore":"Hold","group-hold-"+v.id,"plan-toggle")+'</div>';
    }
    html+='</div>';
    if(plan.moves.length)html+=button("Confirm group movement","group-confirm","wide primary");
  }else html+='<p class="hint">Choose a direction to preview the group.</p>';
  return html+"</div>";
}
function actionDetails(a){
  const pr=a.preview;
  if(!pr.type)return passDetails(a);
  const rows=pr.outcomes.map(o=>[({goal:"Goal",save:"Saved",miss:"Miss / block",failed:"Delivery failed",win:"Win ball",clean:"Clean failure",foul:"Foul without card",yellow:"Foul + yellow"})[o.kind]||o.kind,o.odds]);
  let title=pr.type==="tackle"?a.chance+"% win ball":a.chance+"% goal", detail="";
  if(pr.type==="shot")detail="On target "+pr.onTarget+"% · Save if on target "+pr.saveIfOn+"%<br>Keeper "+pr.L.toFixed(1)+" tiles from shot line · depth "+pr.gDepth+(pr.direct?" · Blocking line":" · Off line");
  if(pr.type==="cross")detail="Delivery "+pr.delivery+"% · Goal if delivered "+pr.shot.chance+"%<br>First-time shot included · Receiver spends 3 energy on delivery";
  if(pr.type==="tackle")detail="Foul "+pr.foul+"% · Yellow "+pr.booking+"% · Penalty "+pr.penalty+"%"+(pr.penalty?"<br>Challenge inside own penalty area":"")+(s.ps[a.id].yellows?"<br>Already booked: another yellow sends player off":"");
  if(pr.type==="penalty")detail="Finishing versus goalkeeper handling";
  return '<div class="pass-details"><b>'+title+'</b><div class="chance-bar"><span style="width:'+a.chance+'%"></span></div><small>'+detail+'</small>'+rows.map(([name,odds])=>'<div class="row odds-row"><span>'+name+'</span><b>'+odds+'%</b></div>').join("")+'</div>';
}
function passDetails(a){
  const pr=a.preview;
  const marking=pr.marking?'<div class="odds-row"><b>'+pr.marking+'</b>'+(pr.markers.length?' · '+pr.markers.map(id=>s.ps[id].name).join(", "):"")+'</div>':"";
  const rows=[["Misplaced pass",pr.outcomes[0].odds],...pr.threats.map(o=>[s.ps[o.id].name+" · "+(o.direct?"Direct block":"Nearby")+" · INT "+o.rating,o.odds]),["Failed reception",pr.outcomes.find(o=>o.kind==="reception").odds]];
  return '<div class="pass-details">'+marking+'<div class="row"><b>'+a.chance+'% completion</b><span class="risk-label '+(pr.threats.some(o=>o.direct)?"blocked":pr.threats.length?"contested":"clear")+'">'+(pr.threats.some(o=>o.direct)?"Blocked lane":pr.threats.length?"Contested lane":"Clear flight")+'</span></div><div class="chance-bar"><span style="width:'+a.chance+'%"></span></div><small>Execution '+pr.execution+'% · Reception '+pr.reception+'% (conditional)</small><details open><summary>Failure probabilities</summary>'+rows.map(([name,odds])=>'<div class="row odds-row"><span>'+name+'</span><b>'+odds+'%</b></div>').join("")+'</details></div>';
}
function fresh(ids, formations, mode, drill, ruleset="overhaul") {
  s = start(
    ids,
    formations,
    mode,
    crypto.getRandomValues(new Uint32Array(1))[0],
    drill,
    ruleset,
  );
  paused = false;
  mobilePage=null;
  save();
  reset();
  close();
}
document.onclick = (e) => {
  let cmd = e.target.closest("button")?.dataset.do;
  if (!cmd) return;
  if (cmd === "close") return close();
  if(cmd.startsWith("pitch-size-")){
    const preference=cmd.slice(11);
    if(["fit","large"].includes(preference)){pitchPreference=preference;try{localStorage.setItem("halfspace-pitch-v1",preference)}catch{}syncLayout();return close();}
  }
  if(cmd.startsWith("ui-")){
    const preference=cmd.slice(3);
    if(["auto","mobile","desktop"].includes(preference)){
      layoutPreference=preference; try{localStorage.setItem(layoutKey,preference)}catch{}
      mobilePage=null; mobileSpecialStamp=""; syncLayout(); return close();
    }
  }
  if(cmd==="mobile-pitch"){mobilePage=null;return render();}
  if(cmd==="mobile-commands")return openSheet("commands");
  if(cmd==="mobile-review")return openSheet("review");
  if(cmd==="mobile-players")return openSheet("players");
  if(cmd==="mobile-targets")return openSheet("targets");
  if(cmd==="mobile-team")return openSheet("team");
  if(cmd==="mobile-end"&&!cpu()&&!s.pending&&!s.half&&!finished(s)){
    return modal('<h2>End your turn?</h2><p>Unused command and movement points expire.</p>'+button("End turn","mobile-end-confirm","wide dark"));
  }
  if(cmd==="mobile-end-confirm"&&!cpu()&&!s.pending&&!s.half&&!finished(s)){dlg.close();return act(null);}

  if (cmd === "report") return report();
  if (cmd === "setup") return setup();
  if (cmd === "start")
    return fresh(
      [0, 1].map((t) => +$("club" + t).value),
      [0, 1].map((t) => forms[$("form" + t).value]),
      modes[$("mode").value],
      $("ruleset").value==="0"?+$("drill").value:Math.min(4,+$("drill").value),
      ["overhaul","revised","classic"][+$("ruleset").value],
    );
  if (cmd === "again") return fresh(s.ids, s.forms, s.mode, s.drill, s.ruleset);
  if (cmd === "resume") {
    resume(
      s,
      [0, 1].map((t) => forms[$("half" + t).value]),
    );
    save();
    reset();
    mobilePage=null;
    return render();
  }
  if (cmd === "pause") {
    paused = !paused;
    return render();
  }
  if (cpu() || s.half || finished(s)) return;
  if(cmd.startsWith("mobile-player-")&&!s.pending){
    const q=s.ps[+cmd.slice(14)];
    if(!q||!activePlayers(s).includes(q)||q.t!==actingTeam(s))return;
    if(group){if(isKeeper(s,q))return;if(group.ids.has(q.id))group.ids.delete(q.id);else group.ids.add(q.id);delete group.overrides[q.id];return render();}
    selected=q.id;kind=pick=tactical=editPlayer=null;edits={};mobilePage="commands";return render();
  }
  if(cmd.startsWith("mobile-target-"))cmd="cell"+cmd.slice(14);
  if(s.pending){
    if(cmd==="restart-confirm"&&restartPick)return act(restartPick);
    if(cmd.startsWith("restart-"))restartPick=legal(s,+cmd.slice(8))[0]||null;
    if(cmd.startsWith("cell")){
      const i=+cmd.slice(4),p=activePlayers(s).find(p=>p.x===i%15&&p.y===Math.floor(i/15));
      if(p)restartPick=legal(s,p.id)[0]||null;
    }
    return render();
  }
  if(cmd==="group-open"&&overhaul(s)){if(mobile)mobilePage="team";group={ids:new Set(),dx:null,dy:null,distance:1,overrides:{}};kind=pick=tactical=editPlayer=null;return render();}
  if(group){
    if(cmd==="group-close"){group=null;if(mobile)mobilePage=null;return render();}
    if(cmd==="group-clear"){group.ids.clear();group.overrides={};}
    else if(cmd.startsWith("group-line-")){group.ids=new Set(groupIds(s,cmd.slice(11)));group.overrides={};}
    else if(cmd.startsWith("group-dir-")){const d=cmd.slice(10);group.dx=+d[0]-1;group.dy=+d[1]-1;}
    else if(cmd.startsWith("group-dist-"))group.distance=+cmd.slice(11);
    else if(cmd.startsWith("group-less-")){const id=+cmd.slice(11);group.overrides[id]=Math.max(0,(group.overrides[id]??group.distance)-1);}
    else if(cmd.startsWith("group-hold-")){const id=+cmd.slice(11);if(Object.hasOwn(group.overrides,id))delete group.overrides[id];else group.overrides[id]=0;}
    else if(cmd==="group-confirm"&&group.dx!=null){const plan=makeGroupPlan(s,[...group.ids],group.dx,group.dy,group.distance,group.overrides);if(plan.moves.length)return act(plan);}
    else if(cmd.startsWith("cell")){
      if(suppressCellClick){suppressCellClick=false;return;}
      const i=+cmd.slice(4),q=activePlayers(s).find(o=>o.t===s.t&&o.x===i%15&&o.y===Math.floor(i/15));
      if(q&&!isKeeper(s,q)){if(group.ids.has(q.id))group.ids.delete(q.id);else group.ids.add(q.id);delete group.overrides[q.id];}
    }else if(cmd==="end")return act(null);
    return render();
  }
  if (cmd === "end") return act(null);
  if (cmd === "confirm" && pick) return act(pick);
  if (cmd.startsWith("plan-")) {
    const name=cmd.slice(5);
    if(name==="confirm"&&tactical){
      const plan=makePlan(s,tactical,edits);
      if(plan.moves.length&&!plan.invalid.length)return act(plan);
    }else if(name==="cancel"){tactical=editPlayer=null;edits={};if(mobile)mobilePage=null;}
    else if(name==="reset"){edits={};editPlayer=null;}
    else if(availableInstructions(s).includes(name)){tactical=name;edits={};editPlayer=null;kind=pick=null;}
    return render();
  }
  if(tactical && cmd.startsWith("edit-")){editPlayer=+cmd.slice(5);if(mobile)mobilePage=null;return render();}
  if(tactical && cmd.startsWith("hold-")){
    const id=+cmd.slice(5),plan=makePlan(s,tactical,edits);
    if(Object.hasOwn(edits,id)&&edits[id]===null)delete edits[id];
    else if(plan.moves.some(m=>m.id===id))edits[id]=null;
    else delete edits[id];
    editPlayer=null;return render();
  }
  if (cmd.startsWith("cell")) {
    const i = +cmd.slice(4),
      same = (a) => a.x === i % 15 && a.y === Math.floor(i / 15);
    const hit = legal(s, selected).filter((a) => a.kind === kind && same(a)).sort((a,b)=>b.chance-a.chance)[0],
      q = activePlayers(s).find(same);
    if(tactical){
      const plan=makePlan(s,tactical,edits);
      const target=editPlayer!=null&&plan.options[editPlayer]?.find(same);
      if(target){edits[editPlayer]={x:target.x,y:target.y};editPlayer=null;if(mobile)mobilePage="team";}
      else if(q && Object.hasOwn(plan.options,q.id))editPlayer=q.id;
      return render();
    }
    if (hit) {pick = hit;if(mobile)mobilePage=kind==="Cross"?"review":null;}
    else if (q) {
      selected = q.id;
      kind = pick = null;
      if(mobile)mobilePage="commands";
    } else return;
  } else if(cmd.startsWith("crossaim")&&pick){pick=legal(s,selected).find(a=>a.kind==="Cross"&&a.to===pick.to&&a.goalY===+cmd.slice(8));}
  else if (cmd.startsWith("aim"))
    pick = legal(s, selected).find(
      (a) => a.kind === "Shoot" && a.y === +cmd.slice(3),
    );
  else {
    kind = cmd === "cancel" ? null : cmd;
    pick = null;
    if(mobile)mobilePage=kind==="Shoot"?"commands":null;
  }
  render();
};
$("guide").onclick = () =>
  modal(
    "<h2>How to play</h2><p>Violet attacks right (up in portrait mode). Gold attacks left (down in portrait mode). Select a player, choose a command and confirm a highlighted target. Each team has 4 CP; each player can spend CP twice per turn.</p><h3>v0.4 · Move the unit</h3><p>Each outfielder has 2 MP (STA 1–3) or 3 MP (STA 4–5). Each tile costs 1 energy, 0 CP. Tap Group move, select a line or individual players (drag a box with a mouse), choose direction and distance, then confirm. Team instructions remain available. Sprint is 2 CP and does not use MP; one sprint or slide per player per turn. Pace controls range.</p><h3>Pass, cross and shoot</h3><p>A receiver is marked if one opponent is adjacent, including diagonally. Two or more means double marked. Move into space before passing. Loft passes bypass the ground lane but the receiver still has to beat any markers. These marking rules apply in v0.4. Cross from a wide final-third cell to an onside teammate in the box; choose the first-time shot target. The 2-CP cross includes the shot if delivered and ends the turn. Shots show keeper positioning, accuracy and save risk.</p><h3>Defending and discipline</h3><p>Standing tackle costs 1 CP. Slide tackle costs 2 CP, targets the opposing carrier within sprint range and can concede a foul, yellow card or penalty on failure. Two yellows result in dismissal. Free kicks are simplified possession restarts. An awarded penalty has its own prompt. Clearance costs 1 CP, creates a loose ball upfield and ends your turn.</p><p>v0.3 retains its one-MP movement and old tackle/shot rules. Classic uses the original CP movement. Start a new match to change ruleset. Play 24 rounds with a half-time break.</p><h3>Mobile controls</h3><p>Layout automatically adapts to your screen. Use Layout to switch manually. Players and Targets provide large list buttons as an alternative to tapping the pitch. Commands opens the selected player's available actions; View pitch closes the tray. Review the odds before confirming.</p>"+
      button("Set up a practice drill","setup","wide primary"));

let drag=null,suppressCellClick=false;
const field=$("pitch");
field.addEventListener("pointerdown",e=>{
  if(!group||e.pointerType!=="mouse"||e.button!==0)return;
  suppressCellClick=false;
  drag={x:e.clientX,y:e.clientY,pointer:e.pointerId,started:false};
});
window.addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.pointer||!group)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6&&!drag.started)return;
  drag.started=true;e.preventDefault();
  let box=$("drag-box");if(!box){box=document.createElement("div");box.id="drag-box";document.body.append(box);}
  Object.assign(box.style,{left:Math.min(e.clientX,drag.x)+"px",top:Math.min(e.clientY,drag.y)+"px",width:Math.abs(e.clientX-drag.x)+"px",height:Math.abs(e.clientY-drag.y)+"px"});
});
window.addEventListener("pointerup",e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const d=drag;drag=null;$("drag-box")?.remove();
  if(!d.started||!group)return;
  const rect=field.getBoundingClientRect(),x0=Math.min(d.x,e.clientX),x1=Math.max(d.x,e.clientX),y0=Math.min(d.y,e.clientY),y1=Math.max(d.y,e.clientY);
  const ids=activePlayers(s).filter(p=>p.t===s.t&&!isKeeper(s,p)).filter(p=>{const x=rect.left+(portrait?(p.y+.5)/9:(p.x+.5)/15)*rect.width,y=rect.top+(portrait?(14.5-p.x)/15:(p.y+.5)/9)*rect.height;return x>=x0&&x<=x1&&y>=y0&&y<=y1;}).map(p=>p.id);
  group.ids=new Set(ids);group.overrides={};suppressCellClick=true;setTimeout(()=>{suppressCellClick=false;},300);render();
});
window.addEventListener("pointercancel",()=>{drag=null;$("drag-box")?.remove();});
$("setup").onclick = setup;
$("layout-option").onclick = layoutMenu;
for(const mq of [phoneMedia,portraitMedia])mq.addEventListener("change",()=>{syncLayout(); render();});
$("report").onclick = report;
try {
  s = JSON.parse(localStorage.getItem(key));
} catch {}
if(s && !s.ruleset) s.ruleset="classic";
if (!s)
  s = start(
    undefined,
    undefined,
    "Standard",
    crypto.getRandomValues(new Uint32Array(1))[0] & 0x7ffffffe,
  );
syncLayout();
reset();
save();
render();
