// What the monitor says: one finding a project, in a sentence and a picture made of lines.
// Every picture follows one rule: a line is one real thing (a sentence, a season, a patient's
// return), and the bright lines are the ones the sentence is about.
//
// The first entry leads. Point at a project's object, or its dock icon, and its finding takes
// the screen. A new project adds one entry here; if its picture needs data, that comes from
// scripts/findings.mjs. `lines` are the headline's line breaks at the monitor's size, at most
// four of about 24 characters.

export const FINDINGS = [
  {
    id: "sec", object: "folder",
    lines: ["73% of sentences in", "companies’ risk reports", "are last year’s,", "word for word."],
    note: ["This is Kellogg’s for 2019. Each dash is", "a sentence, and the bright ones changed."],
    open: "See the study",
    draw: drawFiling,
  },
  {
    id: "nfl", object: "football",
    lines: ["Even the safest plan for", "a survivor pool lasts", "the whole NFL season", "1 time in 43."],
    note: ["Each line is a season, ending the week you’re out.", "One reaches week 18."],
    open: "See this week’s pick",
    draw: drawSeasons,
  },
  {
    id: "box", object: "car",
    lines: ["Fantasy F1 for your", "group chat: every driver,", "once a season."],
    note: ["Each line is a driver. The bright part is the race", "you spend them on."],
    open: "Race the start lights",
    draw: drawGrid,
  },
  {
    id: "thesis", object: "thesis",
    lines: ["The riskiest third, as", "ranked by my model,", "led to over half of", "hospital readmissions."],
    note: ["Each line is one readmission in 100, grouped", "by the model’s ranking."],
    open: "See the thesis",
    draw: drawThirds,
  },
];
export const LEAD = FINDINGS[0];
export const findingFor = (id) => FINDINGS.find((f) => f.id === id) || LEAD;
const byObject = new Map(FINDINGS.map((f) => [f.object, f]));
export const findingOn = (object) => byObject.get(object) || null;

// Lamplight on a blue page: the bright lines are the colour of the lamp beside the monitor.
const QUIET = "#35506f", HALF = "#b0701f", BRIGHT = "#ffa127";

let data = null;
export const setFindings = (d) => { data = d; };

// One line, `k` of the way drawn.
function stroke(g, x, y, w, t, colour) {
  if (w <= 0) return;
  g.fillStyle = colour;
  g.beginPath(); g.roundRect(x, y, Math.max(w, t), t, t / 2); g.fill();
}
// How far along an item is when the whole picture is `k` drawn: they start one after another.
const stagger = (k, at, spread = 0.55) => Math.min(1, Math.max(0, (k - at * spread) / (1 - spread)));

// Break sentences into the lines of a page set in columns: [column, row, x, width, changed],
// x and width as shares of the column. The type is as large as fits the whole filing.
export function setPage(sentences, cols, rows) {
  const flow = (measure) => {
    const out = [];
    let row = 0, at = 0;
    for (const [changed, chars] of sentences) {
      let left = chars;
      while (left > 0) {
        if (measure - at < 1) { row++; at = 0; }
        const run = Math.min(left, measure - at);
        out.push([Math.floor(row / rows), row % rows, at / measure, run / measure, changed]);
        at += run; left -= run;
      }
    }
    return { out, used: row + 1 };
  };
  let measure = 60;
  while (flow(measure).used > cols * rows) measure += 2;
  return flow(measure).out;
}

let page = null;
function drawFiling(g, { x, y, w, h }, k) {
  const cols = 2, gap = 34, pitch = 12, t = 6;
  const rows = Math.floor(h / pitch), cw = (w - gap * (cols - 1)) / cols;
  if (page?.rows !== rows) page = { rows, set: setPage(data.sec.sentences, cols, rows) };
  for (const [c, r, at, run, changed] of page.set) {
    const p = stagger(k, (c + r / rows) / cols);
    const left = Math.min(at * cw, cw - t), full = Math.max(0, run * cw - 5);
    stroke(g, x + c * (cw + gap) + left, y + r * pitch, full * p, t, [QUIET, HALF, BRIGHT][changed]);
  }
}

// How many weeks each of `n` seasons lasts, shortest first, from the odds of still being alive.
export function seasonLengths(alive, n) {
  const left = alive.map((p) => Math.round(p * n));
  return Array.from({ length: n }, (_, i) => left.filter((c) => c >= n - i).length).map((won) => Math.min(alive.length, won + 1));
}
function drawSeasons(g, { x, y, w, h }, k) {
  const { alive } = data.nfl, n = 43, pitch = h / n, t = 5;
  const lengths = seasonLengths(alive, n);
  lengths.forEach((weeks, i) => {
    const last = i === n - 1;
    stroke(g, x, y + i * pitch, w * Math.min(weeks / alive.length, k), last ? 7 : t, last ? BRIGHT : QUIET);
  });
}

// Which race each of the 22 drivers is spent on, for one way to play the season's 24 races.
const SPENT = [6, 15, 2, 20, 11, 23, 8, 0, 17, 13, 4, 21, 9, 18, 1, 12, 7, 22, 3, 16, 10, 19];
function drawGrid(g, { x, y, w, h }, k) {
  const pitch = h / SPENT.length, cell = w / 24, t = 7;
  SPENT.forEach((race, i) => {
    const at = y + i * pitch, p = w * stagger(k, i / SPENT.length);
    stroke(g, x, at, Math.min(p, race * cell - 5), t, QUIET);
    stroke(g, x + race * cell, at, Math.min(p - race * cell, cell - 5), t, BRIGHT);
    stroke(g, x + (race + 1) * cell, at, Math.min(p, w) - (race + 1) * cell, t, QUIET);
  });
}

// 100 readmissions, shared out over the thirds so that they still add up to 100.
export function sharesOf100(shares) {
  const whole = shares.map(Math.floor);
  const order = shares.map((s, i) => [s - whole[i], i]).sort((a, b) => b[0] - a[0]);
  for (let left = 100 - whole.reduce((a, b) => a + b, 0), i = 0; left > 0; left--, i++) whole[order[i][1]]++;
  return whole;
}
function drawThirds(g, { x, y, w, h }, k) {
  const counts = sharesOf100(data.thesis.thirds.map((t) => t.share));
  const gap = 34, cw = (w - gap * 2) / 3, base = y + h - 34, pitch = (h - 34) / 53, t = 4;
  counts.forEach((n, c) => {
    for (let i = 0; i < n; i++) stroke(g, x + c * (cw + gap), base - t - i * pitch, cw * stagger(k, i / 53), t, c === 2 ? BRIGHT : QUIET);
  });
  g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "500 21px 'Instrument Sans', sans-serif"; g.textBaseline = "alphabetic";
  ["Lowest risk", "Middle", "Highest risk"].forEach((name, c) => g.fillText(name, x + c * (cw + gap), base + 32));
}

// The picture for a finding, inside `box`. Without its data, the screen is just the words.
export function drawFinding(g, finding, box, k = 1) {
  if (data || finding.draw === drawGrid) finding.draw(g, box, k);
}
