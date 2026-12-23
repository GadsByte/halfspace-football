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
} from "./engine.mjs";
import { choose } from "./ai.mjs";
const $ = (id) => document.getElementById(id),
  dlg = $("dialog"),
  key = "halfspace-v1";
let s,
  selected,
  kind,
  pick,
  timer,
  paused = false,
  storage = true;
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
  kind = pick = null;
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
  $("round").textContent = "Round " + Math.min(24, 1 + (s.turn >> 1)) + " / 24";
  const actions = auto ? [] : legal(s, selected),
    targets = actions.filter((a) => a.kind === kind);
  const passing = ["Pass", "Loft"].includes(kind);
  const edge = (limit(s) + 0.5) * 100;
  let lines = passing
    ? '<path d="M' +
      (s.t ? 1500 - edge : edge) +
      ' 0v900" stroke="#ffab84" stroke-dasharray="12 8" stroke-width="6"/>'
    : "";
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
      '" stroke="#daff60" stroke-width="9" stroke-dasharray="18 9"/>';
  $("lines").innerHTML = lines;
  $("pitch").innerHTML = Array.from({ length: 135 }, (_, i) => {
    const x = i % 15,
      y = Math.floor(i / 15),
      q = s.ps.find((o) => o.x === x && o.y === y);
    const target = targets.find((a) => a.x === x && a.y === y);
    const ball = q ? q === b : !b && !dist(s.loose, { x, y });
    const name =
      (q ? short(q.t) + " " + q.name : "Cell " + (x + 1) + "," + (y + 1)) +
      (ball ? " · ball" : "") +
      (target ? " " + kind + " " + target.chance + "%" : "");
    return (
      '<button title="' +
      name +
      '" aria-label="' +
      name +
      '" tabindex="' +
      (q || target ? 0 : -1) +
      '" data-do="cell' +
      i +
      '" class="cell ' +
      (!q ? "empty " : q === p ? "chosen " : "") +
      (target ? "target" : "") +
      '">' +
      (q
        ? '<span class="token ' +
          (q.t ? "away" : "") +
          '">' +
          shirt(q) +
          "</span>"
        : "") +
      (ball ? '<span class="ball"></span>' : "") +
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
    "</div></div><hr>";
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
    '/2 actions</small></div><div class="attrs">' +
    ["PAS", "CON", "FIN", "TCK", "PAC", "STA", "HAN"]
      .slice(0, p.id % 11 ? 6 : 7)
      .map((v, i) => "<b><small>" + v + "</small>" + rating(p, i) + "</b>")
      .join("") +
    "</div>";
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
    if (!paused && !dlg.open) timer = setTimeout(() => act(choose(s)), 750);
  } else {
    html +=
      '<div class="actions">' +
      [...new Set(actions.map((a) => a.kind))]
        .map((k) =>
          button(
            k + " · " + actions.find((a) => a.kind === k).cost,
            k,
            k === kind ? "active" : "",
          ),
        )
        .join("") +
      "</div>";
    if (kind === "Shoot")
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
    if (pick)
      html +=
        '<p class="hint">' +
        pick.cost +
        " CP · −" +
        pick.energy +
        " energy<br>" +
        pick.why +
        "</p>" +
        button(
          "Confirm " + kind.toLowerCase() + " · " + pick.chance + "%",
          "confirm",
          "wide primary",
        );
    else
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
    if (kind) html += button("Cancel", "cancel", "wide");
    html += button("End turn →", "end", "wide dark");
  }
  if (s.drill) html += button("Reset practice", "again", "wide");
  $("panel").innerHTML = html;
}
function fresh(ids, formations, mode, drill) {
  s = start(
    ids,
    formations,
    mode,
    crypto.getRandomValues(new Uint32Array(1))[0],
    drill,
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
    );
  if (cmd === "again") return fresh(s.ids, s.forms, s.mode, s.drill);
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
  if (cmd === "confirm") return act(pick);
  if (cmd.startsWith("cell")) {
    const i = +cmd.slice(4),
      same = (a) => a.x === i % 15 && a.y === Math.floor(i / 15);
    const hit = legal(s, selected).find((a) => a.kind === kind && same(a)),
      q = s.ps.find(same);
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
    "<h2>How to play</h2><p>Violet attacks right. Gold attacks left. The white ball marks possession. Select a player, choose a command and tap a lit square. Check the odds before confirming.</p><h3>Make a run</h3><p>Spend four points per turn. Each player can act twice. Move off the ball to open a pass. The dashed line marks the furthest legal receiver. Loft skips defenders in the lane.</p><h3>Win it back</h3><p>Move beside the carrier, then tackle. Support improves your odds. Walk onto a loose ball to collect it. Failed passes and dribbles end your turn.</p><h3>Finish</h3><p>Shoot from the last five columns with two points left. Compare the three targets. Every shot ends your turn. Play 24 rounds with a break after 12.</p><p>Ratings from 1–5 cover passing, control, finishing, tackling, pace, stamina and keeper handling. Energy below 60 and 30 reduces ratings.</p>" +
      button("Set up a practice drill", "setup", "wide primary"),
  );
$("setup").onclick = setup;
$("report").onclick = report;
try {
  s = JSON.parse(localStorage.getItem(key));
} catch {}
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
