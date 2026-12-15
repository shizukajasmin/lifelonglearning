import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { topicLabel } from "../src/i18n.js";
import {
  AGES,
  FORMAL,
  NONFORMAL,
  assignLanes,
  decodeShare,
  encodeShare,
  exampleState,
  plottedRows,
  positionAtAge,
} from "../src/model.js";

test("5歳刻みで、ジャスミンの例は指定の傾きになる", () => {
  const state = exampleState();
  assert.deepEqual(state.rows.map((row) => row.age), AGES);
  const byAge = Object.fromEntries(state.rows.map((row) => [row.age, row.kind]));
  for (const age of [0, 5, 10, 15, 20, 25, 40]) assert.equal(byAge[age], FORMAL, String(age));
  for (const age of [30, 50, 60, 70]) assert.equal(byAge[age], NONFORMAL, String(age));
  for (const age of [35, 45, 55, 65, 75, 80]) assert.equal(byAge[age], null, String(age));
  const rows = plottedRows(state);
  assert.ok(positionAtAge(rows, 12).x < 0);
  assert.ok(positionAtAge(rows, 25).x < 0);
  assert.ok(positionAtAge(rows, 30).x > 0);
  assert.ok(positionAtAge(rows, 40).x < 0);
  assert.ok(positionAtAge(rows, 55).x > 0);
  assert.equal(topicLabel(state.topics[0], "ja"), "ヨガ");
  assert.equal(topicLabel(state.topics[0], "en"), "Yoga");
  assert.equal(topicLabel(state.topics[4], "en"), "Internships");
  const lanes = assignLanes(state.topics);
  const yoga = lanes.find((topic) => topic.sample === "yoga");
  const art = lanes.find((topic) => topic.sample === "art");
  assert.notEqual(yoga.lane, art.lane);
  const sameLane = lanes.filter((topic) => topic.lane === yoga.lane);
  for (let i = 0; i < sameLane.length; i += 1) {
    for (let j = i + 1; j < sameLane.length; j += 1) {
      const overlap = sameLane[i].from < sameLane[j].to && sameLane[j].from < sameLane[i].to;
      assert.equal(overlap, false);
    }
  }
});

test("共有リンクにそれぞれの円と位置が残る", () => {
  const state = exampleState();
  state.topics[0].x = 0.2;
  state.topics[0].w = 0.28;
  state.topics[0].custom = true;
  state.topics[0].text = "surfing";
  assert.equal(topicLabel(state.topics[0], "en"), "surfing");
  const restored = decodeShare(`#${encodeShare(state)}`);
  assert.equal(restored.topics[0].sample, "yoga");
  assert.equal(restored.topics[0].from, 40);
  assert.equal(restored.topics[0].to, 50);
  assert.equal(restored.topics[0].x, 0.2);
  assert.equal(restored.topics[0].w, 0.28);
  assert.equal(restored.topics[0].custom, true);
  assert.equal(topicLabel(restored.topics[1], "ja"), "ファッション");
  assert.equal(restored.rows.find((row) => row.age === 25).kind, FORMAL);
  assert.equal(restored.rows.find((row) => row.age === 30).kind, NONFORMAL);
});

test("カタカナは途中で改行しない", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  const page = html + app;
  for (const text of ["フォーマル・エデュケーション", "ノンフォーマル・エデュケーション", "趣味・社会的な経験", "画像を保存", "ノンフォーマル"]) {
    assert.ok(page.includes(text), text);
  }
  assert.equal(html.includes("＋ 追加"), false);
  assert.match(css, /word-break:\s*keep-all/);
  assert.match(css, /line-break:\s*strict/);
  assert.match(css, /\.hobby-word\s*\{[^}]*white-space:\s*nowrap/s);
});
