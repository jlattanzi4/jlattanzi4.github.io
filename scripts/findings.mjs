// Make data/findings.json: the data behind the pictures on the monitor (room/findings.js).
//
//   node scripts/findings.mjs [folder holding clones of the project repos]
//
// Run by hand when a project's result changes. Each number comes from the project's own
// output, never typed in here:
//   sec     every sentence of Kellogg's fiscal 2019 risk section, from the report's data file
//   nfl     the odds the safest plan for the season is still alive after each week, worked out
//           by the optimizer's own engine from its data as it stood before week 1's first kickoff
//   thesis  readmissions in each third of the test set, by predicted risk, from the rendered report

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { firstKickoffs } from "./survivor.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Sentences in reading order as [how much changed, characters].
// 0: word for word. 1: edited. 2: reworded or new. Sentences that were cut aren't in the filing.
const CHANGED = { exact: 0, near: 1, paraphrase: 2, new: 2 };
export function filing(sentences) {
  return sentences.filter((s) => s.label !== "removed").map((s) => {
    if (!(s.label in CHANGED)) throw new Error(`unknown label ${s.label}`);
    return [CHANGED[s.label], s.chars];
  });
}

// The chance a path is still alive after each of its weeks.
export function alive(path, price) {
  let p = 1;
  return path.map(({ week, team }) => (p *= price(week, team)));
}

export function thirds(html) {
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return ["Low", "Moderate", "High"].map((name) => {
    const m = text.match(new RegExp(`${name} Risk (\\d{4,}) (0\\.\\d+) (\\d+\\.\\d)`));
    if (!m) throw new Error(`no ${name} Risk row in the report`);
    return { stays: Number(m[1]), rate: Number(m[2]), share: Number(m[3]) };
  });
}

async function main() {
  const code = resolve(process.argv[2] || resolve(ROOT, ".."));

  const example = JSON.parse(readFileSync(resolve(code, "sec-risk-classifier/docs/data/report.json"), "utf8")).example;

  const repo = resolve(code, "nfl-survivor-optimizer");
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 64 << 20 });
  const { indexByWeek, bestPath } = await import(pathToFileURL(resolve(repo, "docs/js/optimizer.js")).href);
  const file = "docs/data/season.json";
  const kick = firstKickoffs(JSON.parse(git("show", `HEAD:${file}`))).get(1);
  const rev = git("log", "-1", "--format=%H", `--before=${new Date(kick).toISOString()}`, "--", file).trim();
  const season = JSON.parse(git("show", `${rev}:${file}`));
  const byWeek = indexByWeek(season.games, { now: kick - 60_000 });
  const weeks = Array.from({ length: 18 }, (_, i) => i + 1);
  const path = bestPath(byWeek, season.teams.map((t) => t.abbr), [], weeks);
  const curve = alive(path, (week, team) => byWeek.get(week).find((g) => g.team === team).p);

  const out = {
    sec: { company: "Kellogg", fiscal: 2019, sentences: filing(example.sentences) },
    nfl: { season: season.season, as_of: season.generated_at, alive: curve.map((p) => Number(p.toFixed(4))) },
    thesis: { thirds: thirds(readFileSync(resolve(code, "icu-readmission-prediction/report/capstone_analysis.html"), "utf8")) },
  };
  writeFileSync(resolve(ROOT, "data/findings.json"), JSON.stringify(out) + "\n");
  console.log(`findings: ${out.sec.sentences.length} sentences; 1 season in ${(1 / curve.at(-1)).toFixed(1)}; thirds ${out.thesis.thirds.map((t) => t.share).join(", ")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(`findings: not written: ${e.message}`); process.exit(1); });
}
