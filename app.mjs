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
  sprintRange,
} from "./engine.mjs";
import { choose } from "./ai.mjs";
import { instructions, availableInstructions, makePlan } from "./tactics.mjs";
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
  editPlayer = null;
const modes = ["Standard", "Easy", "Expert", "Local versus"];
const drills = [
  "Full match",
  "Build from the back",
  "Press the defender",
  "One on one",
  "Protect a lead",
];
const hint = [
  "",
  "Find a short pass out of defence.",
  "Select the forward beside the ball and tackle.",
  "Choose Shoot and compare all three targets.",
  "Two rounds left. Stop the central attack.",
];
const forms = Object.keys(shapes),
  defaultShape = [0, 2, 1, 0];
const club = (t) => clubs[s.ids[t]],
  short = (t) => club(t).slice(0, 3).toUpperCase();
const cpu = () => s.mode !== "Local versus" && s.t === 1;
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
      select("ruleset", ["Revised · tactical movement", "Classic · original rules"], 0, "Ruleset") +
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
  kind = pick = tactical = editPlayer = null;
  edits = {};
  const b = s.ps[s.ball] || s.loose;
  selected = s.ps
    .filter((p) => p.t === s.t && p.used < 2)
    .sort((a, c) => dist(a, b) - dist(c, b))[0].id;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    storage = false;
  }
}
function act(a) {
  const turn = s.turn;
  play(s, a);
  save();
  reset();
  if (s.turn !== turn && s.mode === "Local versus" && !s.half && s.turn < 48) {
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
  const over = s.turn === 48,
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
      ? (s.mode === "Local versus" ? "Player 2" : "CPU") + " ←"
      : "Player 1 →") +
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
      : short(s.t) + (auto ? " · Computer" : " · Your turn");
  $("round").textContent = (revised(s)?"Tactical":"Classic")+" · Round " + Math.min(24, 1 + (s.turn >> 1)) + " / 24";
  const actions = auto ? [] : legal(s, selected),
    targets = actions.filter((a) => a.kind === kind);
  const passing = ["Pass", "Loft"].includes(kind);
  const plan = revised(s) && tactical && !auto && !s.half && !over ? makePlan(s,tactical,edits) : null;
  const editTargets = editPlayer!=null ? plan?.options[editPlayer] || [] : [];
  const mp = s.ps.filter(o=>o.t===s.t&&o.mp).length;
  const risk = a=>a.preview?.threats.some(o=>o.direct)?"blocked":a.preview?.threats.length?"contested":"clear";
  const riskColor = a=>({blocked:"#ff9999",contested:"#ffd66e",clear:"#c4fa54"})[risk(a)];
  const edge = (limit(s) + 0.5) * 100;
  let lines = passing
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
  if (plan) for (const move of plan.moves) {
    const x1=move.fromX*100+50,y1=move.fromY*100+50,x2=move.x*100+50,y2=move.y*100+50;
    const angle=Math.atan2(y2-y1,x2-x1), ux=Math.cos(angle),uy=Math.sin(angle);
    lines+='<circle cx="'+x2+'" cy="'+y2+'" r="36" fill="#c4fa54" fill-opacity=".17" stroke="#c4fa54" stroke-width="4" stroke-dasharray="7 5"/><path d="M'+(x1+ux*30)+' '+(y1+uy*30)+'L'+(x2-ux*20)+' '+(y2-uy*20)+'" stroke="#c4fa54" stroke-width="7" marker-end="url(#arrow)"/>';
  }
  if (pick)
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
      q = s.ps.find((o) => o.x === x && o.y === y);
    const target = targets.find((a) => a.x === x && a.y === y);
    const editTarget=editTargets.some(a=>a.x===x&&a.y===y);
    const ghost=plan?.moves.find(a=>a.x===x&&a.y===y);
    const threat=pick?.preview?.threats.find(o=>q?.id===o.id);
    const passClass=target&&passing&&target.preview ? " risk-"+risk(target) : "";
    const ball = q ? q === b : !b && !dist(s.loose, { x, y });
    const name =
      (q ? short(q.t) + " " + q.name : "Cell " + (x + 1) + "," + (y + 1)) +
      (ball ? " · ball" : "") +
      (target ? " " + kind + " " + target.chance + "%" : "") + (editTarget?" · legal plan destination":"")+(threat?" · "+(threat.direct?"Direct blocker":"Nearby interceptor"):"");
    return (
      '<button title="' +
      name +
      '" aria-label="' +
      name +
      '" tabindex="' +
      (q || target || editTarget ? 0 : -1) +
      '" data-do="cell' +
      i +
      '" class="cell ' +
      (!q ? "empty " : q === p ? "chosen " : "") +
      (target ? "target" : "") + passClass + (editTarget?" edit-target":"")+(ghost?" ghost-cell":"")+(threat?(threat.direct?" blocker":" nearby-threat"):"") + (q && editPlayer===q.id?" edit-player":"") +
      '">' +
      (q
        ? '<span class="token ' +
          (q.t ? "away" : "") +
          '">' +
          shirt(q) +
          "</span>"
        : "") +
      (ball ? '<span class="ball"></span>' : "") +
      (revised(s)&&q?.t===s.t&&q.mp&&q.id!==s.ball?'<span class="mp-dot" title="Movement available"></span>':"")+
      (passing&&target?.preview?'<span class="odds-tag">'+target.chance+'%</span>':"")+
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
    "</div></div>"+(revised(s)?'<div class="row movement-row"><small>Team movement</small><b>'+mp+'/10 MP</b></div><small>One move per outfielder · 0 CP</small>':"")+"<hr>";
  html +=
    "<small>" +
    short(p.t) +
    " / " +
    p.role +
    "</small><h2>#" +
    shirt(p) +
    " " +
    p.name +
    '</h2><div class="row"><small>Energy ' +
    p.e +
    "%</small><small>" +
    p.used +
    '/2 '+(revised(s)?"CP actions":"actions")+'</small></div><div class="attrs">' +
    [["PAS",0,"Passing"],["CON",1,"Control"],["FIN",2,"Finishing"],["TCK",3,"Tackling"],...(revised(s)?[["INT",7,"Interceptions"]]:[]),["PAC",4,"Pace"],["STA",5,"Stamina"],...(p.id%11===0?[["HAN",6,"Keeper handling"]]:[])]
      .map(([v,i,label])=>'<b title="'+label+'"><small>'+v+'</small>'+rating(p,i)+'</b>')
      .join("") +
    "</div>";
  if(!revised(s)&&!over&&!s.half) html+='<p class="hint">Classic rules. Choose New match to play the tactical movement update.</p>';
  if(revised(s)&&!over&&!s.half) html+='<div class="player-move"><small>'+ (p.id%11===0?"Keeper · CP movement":p.t!==s.t?"Opponent":p.mp?(p.id===s.ball?"MP ready when off ball":"1 MP available"):"MP spent")+'</small><small>Sprint: '+(sprintRange(p)<=1?"Pace too low":p.id===s.ball?"Off ball only":p.id%11!==0&&!p.mp?"MP spent":p.e<6?"Low energy":s.cp<2?"Needs 2 CP":p.used>=2?"Action limit":sprintRange(p)+" cells")+'</small></div>';
  if (over) {
    html =
      "<small>Full time</small><h2>" +
      (s.score[0] === s.score[1]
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
  } else {
    if(revised(s)) {
      html+='<div class="team-instructions"><details '+(plan?'open':'')+'><summary>Team instructions <span>'+mp+' MP</span></summary><div class="actions tactics">'+availableInstructions(s).map(k=>button(instructions[k].label,"plan-"+k,tactical===k?"active":"")).join("")+'</div>';
      if(plan){
        html+='<p class="hint">'+instructions[tactical].description+'</p><div class="plan-summary"><b>'+plan.moves.length+' players moving</b><small>0 CP · '+plan.moves.length+' MP · 2 energy each</small></div>';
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
    if(!plan) html +=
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
    if (!plan && kind === "Shoot")
      html +=
        '<p class="hint">Aim at goal</p><div class="actions">' +
        targets
          .map((a) =>
            button(
              ["Top", "Centre", "Bottom"][a.y - 3] + " " + a.chance + "%",
              "aim" + a.y,
              pick?.y === a.y ? "active" : "",
            ),
          )
          .join("") +
        "</div>";
    if (!plan && pick)
      html +=
        '<p class="hint">' +
        pick.cost +
        " CP"+(pick.mp?" · "+pick.mp+" MP":"")+" · −" +
        pick.energy +
        " energy<br>" +
        pick.why +
        "</p>" +
        (pick.preview ? passDetails(pick) : "") +
        (revised(s)&&mp>0&&(pick.cost===s.cp||kind==="Shoot"||kind==="Clearance")?'<p class="warning">This action ends the turn. Unused movement expires.</p>':"") +
        button(
          "Confirm " + kind.toLowerCase() + " · " + pick.chance + "%",
          "confirm",
          "wide primary",
        );
    else if(!plan)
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
    if (!plan && kind) html += button("Cancel", "cancel", "wide");
    html += button("End turn →", "end", "wide dark");
  }
  if (s.drill) html += button("Reset practice", "again", "wide");
  $("panel").innerHTML = html;
}
function passDetails(a){
  const pr=a.preview;
  const rows=[["Misplaced pass",pr.outcomes[0].odds],...pr.threats.map(o=>[s.ps[o.id].name+" · "+(o.direct?"Direct block":"Nearby")+" · INT "+o.rating,o.odds]),["Failed reception",pr.outcomes.find(o=>o.kind==="reception").odds]];
  return '<div class="pass-details"><div class="row"><b>'+a.chance+'% completion</b><span class="risk-label '+(pr.threats.some(o=>o.direct)?"blocked":pr.threats.length?"contested":"clear")+'">'+(pr.threats.some(o=>o.direct)?"Blocked lane":pr.threats.length?"Contested lane":"Clear flight")+'</span></div><div class="chance-bar"><span style="width:'+a.chance+'%"></span></div><small>Execution '+pr.execution+'% · Reception '+pr.reception+'% (conditional)</small><details open><summary>Failure probabilities</summary>'+rows.map(([name,odds])=>'<div class="row odds-row"><span>'+name+'</span><b>'+odds+'%</b></div>').join("")+'</details></div>';
}
function fresh(ids, formations, mode, drill, ruleset="revised") {
  s = start(
    ids,
    formations,
    mode,
    crypto.getRandomValues(new Uint32Array(1))[0],
    drill,
    ruleset,
  );
  paused = false;
  save();
  reset();
  close();
}
document.onclick = (e) => {
  const cmd = e.target.closest("button")?.dataset.do;
  if (!cmd) return;
  if (cmd === "close") return close();
  if (cmd === "report") return report();
  if (cmd === "setup") return setup();
  if (cmd === "start")
    return fresh(
      [0, 1].map((t) => +$("club" + t).value),
      [0, 1].map((t) => forms[$("form" + t).value]),
      modes[$("mode").value],
      +$("drill").value,
      $("ruleset").value==="1"?"classic":"revised",
    );
  if (cmd === "again") return fresh(s.ids, s.forms, s.mode, s.drill, revised(s)?"revised":"classic");
  if (cmd === "resume") {
    resume(
      s,
      [0, 1].map((t) => forms[$("half" + t).value]),
    );
    save();
    reset();
    return render();
  }
  if (cmd === "pause") {
    paused = !paused;
    return render();
  }
  if (cpu() || s.half || s.turn === 48) return;
  if (cmd === "end") return act(null);
  if (cmd === "confirm" && pick) return act(pick);
  if (cmd.startsWith("plan-")) {
    const name=cmd.slice(5);
    if(name==="confirm"&&tactical){
      const plan=makePlan(s,tactical,edits);
      if(plan.moves.length&&!plan.invalid.length)return act(plan);
    }else if(name==="cancel"){tactical=editPlayer=null;edits={};}
    else if(name==="reset"){edits={};editPlayer=null;}
    else if(availableInstructions(s).includes(name)){tactical=name;edits={};editPlayer=null;kind=pick=null;}
    return render();
  }
  if(tactical && cmd.startsWith("edit-")){editPlayer=+cmd.slice(5);return render();}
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
    const hit = legal(s, selected).find((a) => a.kind === kind && same(a)),
      q = s.ps.find(same);
    if(tactical){
      const plan=makePlan(s,tactical,edits);
      const target=editPlayer!=null&&plan.options[editPlayer]?.find(same);
      if(target){edits[editPlayer]={x:target.x,y:target.y};editPlayer=null;}
      else if(q && Object.hasOwn(plan.options,q.id))editPlayer=q.id;
      return render();
    }
    if (hit) pick = hit;
    else if (q) {
      selected = q.id;
      kind = pick = null;
    } else return;
  } else if (cmd.startsWith("aim"))
    pick = legal(s, selected).find(
      (a) => a.kind === "Shoot" && a.y === +cmd.slice(3),
    );
  else {
    kind = cmd === "cancel" ? null : cmd;
    pick = null;
  }
  render();
};
$("guide").onclick = () =>
  modal(
    "<h2>How to play</h2><p>Violet attacks right. Gold attacks left. The white ball marks possession. Select a player, choose a command and tap a highlighted square.</p><h3>Move the team</h3><p>In Tactical mode, each outfielder gets one personal movement point per turn. Reposition off the ball for 0 CP and 2 energy, or choose a team instruction to preview several moves. Sprint costs 2 CP and uses the player's MP. Pace 1 cannot sprint; pace 2–3 reaches two cells; pace 4–5 reaches three. Keepers move using CP. Spend movement before your final CP action.</p><h3>Pass and shoot</h3><p>Each team gets four CP and each player may issue up to two CP actions. Ground passes have separate execution, interception and reception risks; every lane defender matters. Green, amber and red highlight clear, contested and blocked lanes. Loft goes over interior threats for 2 CP. Shooting costs 2 CP and always ends the turn.</p><h3>Defend and clear</h3><p>Move beside the carrier, then tackle for 1 CP. Support improves your odds. Collect a loose ball for 1 CP. Clearance costs 1 CP, sends the ball upfield into an empty cell, and ends your turn. Failed passes and dribbles also end the turn.</p><p>INT measures interception ability, separate from TCK. Energy below 60 and 30 reduces ratings. Play 24 rounds with a half-time break. Classic uses the original rules and shared CP movement.</p>" +
      button("Set up a practice drill", "setup", "wide primary"),
  );
$("setup").onclick = setup;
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
reset();
save();
render();
