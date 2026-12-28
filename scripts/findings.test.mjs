import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filing, alive, thirds } from "./findings.mjs";
import { FINDINGS, setPage, seasonLengths, sharesOf100 } from "../room/findings.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const data = JSON.parse(read("data/findings.json"));
const html = read("index.html");

test("a filing keeps its sentences in order, without the ones that were cut", () => {
  const s = (label) => ({ label, chars: 10 });
  assert.deepEqual(filing(["exact", "removed", "near", "new"].map(s)), [[0, 10], [1, 10], [2, 10]]);
  assert.throws(() => filing([s("other")]));
});

test("a page holds the whole filing", () => {
  const set = setPage(data.sec.sentences, 2, 39);
  assert.ok(set.every(([c, r, x, w]) => c < 2 && r < 39 && x >= 0 && x + w <= 1 + 1e-9));
});

test("odds of being alive multiply", () => {
  assert.deepEqual(alive([{ week: 1, team: "A" }, { week: 2, team: "B" }], () => 0.5), [0.5, 0.25]);
});

test("the words say what the data says", () => {
  const n = Math.round(1 / data.nfl.alive.at(-1));
  assert.ok(FINDINGS.find((f) => f.id === "nfl").lines.join(" ").includes(`1 time in ${n}`));
  assert.equal(html.split(`1 in ${n} chance`).length - 1, 2);
  assert.equal(html.split(`${data.thesis.thirds[2].share}% of readmissions`).length - 1, 2);
});

test("one season in 43 reaches the end, and none ends before week 1", () => {
  const weeks = seasonLengths(data.nfl.alive, 43);
  assert.equal(weeks.length, 43);
  assert.equal(data.nfl.alive.map((p) => Math.round(p * 43)).at(-1), 1);
  assert.equal(Math.min(...weeks), 1);
  assert.deepEqual(weeks, [...weeks].sort((a, b) => a - b));
});

test("100 readmissions stay 100", () => {
  assert.deepEqual(sharesOf100(data.thesis.thirds.map((t) => t.share)), [15, 32, 53]);
});

test("the report's table is read by name", () => {
  const row = (n, r, s) => `<td>${n}</td><td>26635</td><td>${r}</td><td>${s}</td>`;
  assert.equal(thirds(row("Low Risk", "0.097", "15.3") + row("Moderate Risk", "0.203", "32.1") + row("High Risk", "0.331", "52.5"))[2].share, 52.5);
});
