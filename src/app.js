import { hitTopic, render } from "./draw.js";
import { LANG_KEY, t, topicLabel } from "./i18n.js";
import {
  AGES,
  FORMAL,
  HOBBY_MAX,
  MAX_TOPICS,
  NONFORMAL,
  NOTE_MAX,
  STORAGE_KEY,
  animationSeconds,
  compactState,
  createEmpty,
  decodeShare,
  encodeShare,
  exampleState,
  expandState,
  plottedRows,
  positionAtAge,
  sanitizeText,
  snapAge,
  topicSpan,
  uid,
} from "./model.js";

const canvas = document.getElementById("chart");
const stage = document.querySelector(".stage");
const list = document.getElementById("rows");
const hobbyList = document.getElementById("hobby-list");
const hobbyInput = document.getElementById("hobby-input");
const newFrom = document.getElementById("new-from");
const newTo = document.getElementById("new-to");
const playButton = document.getElementById("play");
const ctx = canvas.getContext("2d");

let state = createEmpty();
let lang = "ja";
let playing = false;
let playToken = 0;
let rig = null;
let cursor = null;
let layout = null;
let drag = null;

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? expandState(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function initialLang() {
  const query = new URLSearchParams(location.search).get("lang");
  if (query === "en" || query === "ja") return query;
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "ja") return saved;
  } catch { /* private mode */ }
  return "ja";
}

function writeUrl() {
  const url = new URL(location.href);
  url.searchParams.set("lang", lang);
  url.hash = encodeShare(state);
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (`${location.pathname}${location.search}${location.hash}` !== next) {
    history.replaceState(null, "", next);
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(compactState(state)));
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
  writeUrl();
}

function boot() {
  lang = initialLang();
  const shared = location.hash ? decodeShare(location.hash) : null;
  const stored = readStore();
  state = shared || stored || createEmpty();
  applyChrome();
  fillAgeSelect(newFrom, 40);
  fillAgeSelect(newTo, 50);
  renderRows();
  renderTopics();
  paint();
  document.fonts.ready.then(() => paint());
}

function term(text) {
  const span = document.createElement("span");
  span.className = "term";
  span.textContent = text;
  return span;
}

function applyChrome() {
  document.documentElement.lang = lang === "en" ? "en" : "ja";
  document.title = t(lang, "title");
  const description = t(lang, "description");
  document.querySelector('meta[name="description"]').setAttribute("content", description);
  document.querySelector('meta[property="og:title"]').setAttribute("content", t(lang, "title"));
  document.querySelector('meta[property="og:description"]').setAttribute("content", description);
  document.querySelector('meta[name="twitter:title"]').setAttribute("content", t(lang, "title"));
  document.querySelector('meta[name="twitter:description"]').setAttribute("content", description);
  document.querySelector("h1").textContent = t(lang, "title");
  const intro = document.querySelector(".intro");
  intro.replaceChildren();
  if (lang === "ja") {
    intro.append(term("フォーマル・エデュケーション"), "は、学校や大学で行われる学びです。");
    intro.append(document.createElement("br"));
    intro.append(term("ノンフォーマル・エデュケーション"), "は、学校の外で計画された学びです。");
  } else {
    intro.append("Formal education is the learning that happens at school or university. ");
    intro.append("Non-formal education is planned learning that happens outside school.");
  }
  document.querySelector(".form").setAttribute("aria-label", t(lang, "form"));
  document.querySelector(".map").setAttribute("aria-label", t(lang, "map"));
  canvas.setAttribute("aria-label", t(lang, "chart"));
  document.querySelector(".hobbies h2").textContent = t(lang, "hobbies");
  hobbyInput.placeholder = topicLabel({ sample: "yoga", custom: false }, lang);
  hobbyInput.setAttribute("aria-label", t(lang, "topic"));
  document.querySelector("#new-from").setAttribute("aria-label", t(lang, "topicStart"));
  document.querySelector("#new-to").setAttribute("aria-label", t(lang, "topicEnd"));
  document.querySelector("#hobby-form button").textContent = t(lang, "add");
  document.querySelector('label[for="new-from"], #hobby-form label')?.replaceChildren;
  const labels = document.querySelectorAll("#hobby-form label");
  if (labels[0]) labels[0].firstChild.textContent = `${t(lang, "from")} `;
  if (labels[1]) labels[1].firstChild.textContent = `${t(lang, "to")} `;
  playButton.textContent = playing ? t(lang, "pause") : t(lang, "play");
  document.getElementById("png").textContent = t(lang, "save");
  document.getElementById("share").textContent = t(lang, "share");
  document.getElementById("example").textContent = t(lang, "example");
  document.getElementById("lang-en").setAttribute("aria-pressed", lang === "en" ? "true" : "false");
  document.getElementById("lang-ja").setAttribute("aria-pressed", lang === "ja" ? "true" : "false");
}

function setLang(next) {
  if (next !== "en" && next !== "ja" || next === lang) return;
  lang = next;
  persist();
  applyChrome();
  fillAgeSelect(newFrom, Number(newFrom.value));
  fillAgeSelect(newTo, Number(newTo.value));
  renderRows();
  renderTopics();
  paint();
}

function fillAgeSelect(select, selected) {
  select.replaceChildren();
  for (const age of AGES) {
    const option = document.createElement("option");
    option.value = String(age);
    option.textContent = t(lang, "ageOption")(age);
    select.append(option);
  }
  select.value = String(selected);
}

function paint() {
  const cssWidth = stage.clientWidth || 320;
  const cssHeight = cssWidth < 720
    ? Math.max(780, Math.round(window.innerHeight * 0.92))
    : Math.max(860, Math.round(window.innerHeight * 0.88));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout = render(ctx, cssWidth, cssHeight, state, { cursor, rig, lang });
}

function stopPlay() {
  playing = false;
  playToken += 1;
  rig = null;
  cursor = null;
  playButton.textContent = t(lang, "play");
}

function renderRows() {
  list.replaceChildren();
  for (const row of state.rows) list.append(rowView(row));
}

function rowView(row) {
  const item = document.createElement("li");
  item.className = "row";

  const age = document.createElement("span");
  age.className = "age";
  age.textContent = t(lang, "age")(row.age);

  const kind = document.createElement("div");
  kind.className = "kind";
  kind.setAttribute("role", "group");
  kind.setAttribute("aria-label", t(lang, "rowLabel")(row.age));
  kind.append(kindButton(row, FORMAL, t(lang, "formal")), kindButton(row, NONFORMAL, t(lang, "nonformal")));

  const note = document.createElement("input");
  note.className = "note";
  note.type = "text";
  note.maxLength = NOTE_MAX;
  note.placeholder = t(lang, "note");
  note.setAttribute("aria-label", t(lang, "noteLabel")(row.age));
  note.value = row.note;
  note.addEventListener("input", () => {
    row.note = sanitizeText(note.value, NOTE_MAX, { trim: false });
    persist();
    paint();
  });
  note.addEventListener("blur", () => {
    row.note = sanitizeText(note.value, NOTE_MAX);
    note.value = row.note;
    persist();
    paint();
  });

  item.append(age, kind, note);
  return item;
}

function kindButton(row, kind, label) {
  const button = document.createElement("button");
  button.type = "button";
    button.dataset.kind = kind;
    button.textContent = label;
  button.setAttribute("aria-pressed", row.kind === kind ? "true" : "false");
  button.addEventListener("click", () => {
    row.kind = row.kind === kind ? null : kind;
    stopPlay();
    const group = button.parentElement;
    for (const child of group.querySelectorAll("button")) {
      child.setAttribute("aria-pressed", child.dataset.kind === row.kind ? "true" : "false");
    }
    persist();
    paint();
  });
  return button;
}

function renderTopics() {
  hobbyList.replaceChildren();
  for (const topic of state.topics) hobbyList.append(topicView(topic));
}

function topicView(topic) {
  const item = document.createElement("li");
  item.dataset.id = topic.id;
  const word = document.createElement("input");
  word.className = "hobby-word";
  word.value = topicLabel(topic, lang);
  word.maxLength = HOBBY_MAX;
  word.setAttribute("aria-label", t(lang, "topic"));
  word.addEventListener("input", () => {
    topic.custom = true;
    topic.text = sanitizeText(word.value, HOBBY_MAX, { trim: false });
    persist();
    paint();
  });
  word.addEventListener("blur", () => {
    topic.custom = true;
    topic.text = sanitizeText(word.value, HOBBY_MAX);
    word.value = topic.text;
    persist();
    paint();
  });
  const range = document.createElement("div");
  range.className = "topic-range";
  range.append(ageSelect(t(lang, "from"), topic, "from"), ageSelect(t(lang, "to"), topic, "to"));
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = t(lang, "remove");
  remove.addEventListener("click", () => {
    state.topics = state.topics.filter((itemTopic) => itemTopic.id !== topic.id);
    persist();
    renderTopics();
    paint();
  });
  item.append(word, remove, range);
  return item;
}

function ageSelect(labelText, topic, key) {
  const label = document.createElement("label");
  label.append(document.createTextNode(labelText));
  const select = document.createElement("select");
  select.className = key;
  for (const age of AGES) {
    const option = document.createElement("option");
    option.value = String(age);
    option.textContent = t(lang, "ageOption")(age);
    select.append(option);
  }
  select.value = String(topic[key]);
  select.addEventListener("change", () => {
    topic[key] = snapAge(select.value);
    const span = topicSpan(topic);
    topic.from = span.from;
    topic.to = span.to;
    syncTopicFields(topic);
    persist();
    paint();
  });
  label.append(select);
  return label;
}

function syncTopicFields(topic) {
  const item = hobbyList.querySelector(`li[data-id="${topic.id}"]`);
  if (!item) return;
  item.querySelector(".from").value = String(topic.from);
  item.querySelector(".to").value = String(topic.to);
}

function addTopic() {
  const text = sanitizeText(hobbyInput.value, HOBBY_MAX);
  if (!text || state.topics.length >= MAX_TOPICS) return;
  state.topics.push({
    id: uid(),
    text,
    from: snapAge(newFrom.value),
    to: snapAge(newTo.value),
    x: null,
  });
  const added = state.topics[state.topics.length - 1];
  const span = topicSpan(added);
  added.from = span.from;
  added.to = span.to;
  hobbyInput.value = "";
  persist();
  renderTopics();
  paint();
}

document.getElementById("hobby-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addTopic();
});

playButton.addEventListener("click", () => {
  const rows = plottedRows(state);
  if (rows.length < 2) return;
  if (playing) {
    stopPlay();
    paint();
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    const last = rows[rows.length - 1];
    cursor = last.age;
    rig = { value: last.age, x: last.kind === NONFORMAL ? 0.62 : -0.62 };
    paint();
    return;
  }
  const token = ++playToken;
  playing = true;
  playButton.textContent = t(lang, "pause");
  const seconds = animationSeconds(rows);
  const started = performance.now();
  const from = rows[0].age;
  const to = rows[rows.length - 1].age;
  const frame = (now) => {
    if (token !== playToken) return;
    const t = Math.min(1, (now - started) / (seconds * 1000));
    const age = from + (to - from) * t;
    cursor = age;
    rig = positionAtAge(rows, age);
    paint();
    if (t < 1) requestAnimationFrame(frame);
    else {
      playing = false;
      playButton.textContent = t(lang, "play");
    }
  };
  requestAnimationFrame(frame);
});

document.getElementById("png").addEventListener("click", async () => {
  const poster = document.createElement("canvas");
  poster.width = 1400;
  poster.height = 1700;
  render(poster.getContext("2d"), 1400, 1700, state, {});
  const blob = await new Promise((resolve) => poster.toBlob(resolve, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pendulum.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

document.getElementById("share").addEventListener("click", async () => {
  const hash = encodeShare(state);
  history.replaceState(null, "", `#${hash}`);
  const button = document.getElementById("share");
  try {
    await navigator.clipboard.writeText(location.href);
    const previous = button.textContent;
    button.textContent = "コピーしました";
    setTimeout(() => { button.textContent = previous; }, 1400);
  } catch {
    button.textContent = "リンクをコピー";
  }
});

document.getElementById("example").addEventListener("click", () => {
  state = exampleState();
  stopPlay();
  renderRows();
  renderTopics();
  persist();
  paint();
});

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function ageAt(y) {
  return layout ? layout.ageAt(y) : 0;
}

function xAt(px) {
  return layout ? layout.xAt(px) : 0;
}

canvas.addEventListener("pointerdown", (event) => {
  if (!layout) return;
  const point = pointerPosition(event);
  const hit = hitTopic(layout.circles, point.x, point.y);
  if (!hit) return;
  event.preventDefault();
  try { canvas.setPointerCapture(event.pointerId); } catch { /* already gone */ }
  const topic = state.topics.find((item) => item.id === hit.id);
  if (!topic) return;
  if (topic.x == null) topic.x = Math.min(1, Math.max(-1, xAt(hit.cx)));
  drag = {
    id: topic.id,
    part: hit.part,
    startX: point.x,
    startY: point.y,
    startCx: hit.cx,
    rx: hit.rx,
    from: topic.from,
    to: topic.to,
  };
  canvas.style.cursor = hit.part === "body" ? "grabbing" : hit.part === "left" || hit.part === "right" ? "ew-resize" : "ns-resize";
}, { passive: false });

canvas.addEventListener("pointermove", (event) => {
  if (!drag || !layout) {
    if (!layout) return;
    const point = pointerPosition(event);
    const hit = hitTopic(layout.circles, point.x, point.y);
    const horizontal = hit && (hit.part === "left" || hit.part === "right");
    canvas.style.cursor = hit ? (hit.part === "body" ? "grab" : horizontal ? "ew-resize" : "ns-resize") : "default";
    return;
  }
  event.preventDefault();
  const topic = state.topics.find((item) => item.id === drag.id);
  if (!topic) return;
  const point = pointerPosition(event);
  if (drag.part === "body") {
    const shift = Math.round((ageAt(point.y) - ageAt(drag.startY)) / 5) * 5;
    const span = drag.to - drag.from;
    let from = drag.from + shift;
    let to = drag.to + shift;
    if (from < 0) { from = 0; to = span; }
    if (to > 80) { to = 80; from = 80 - span; }
    topic.from = from;
    topic.to = to;
    let cx = drag.startCx + (point.x - drag.startX);
    cx = Math.min(layout.nonRight - drag.rx, Math.max(layout.nonLeft + drag.rx, cx));
    topic.x = Math.min(1, Math.max(0, xAt(cx)));
    topic.w = drag.rx / layout.nonW;
  } else if (drag.part === "top") {
    topic.to = Math.min(80, Math.max(drag.from + 5, snapAge(ageAt(point.y))));
  } else if (drag.part === "bottom") {
    topic.from = Math.max(0, Math.min(drag.to - 5, snapAge(ageAt(point.y))));
  } else {
    const rightFixed = drag.part === "left" ? drag.startCx + drag.rx : null;
    const leftFixed = drag.part === "right" ? drag.startCx - drag.rx : null;
    let left = drag.part === "left" ? point.x : leftFixed;
    let right = drag.part === "right" ? point.x : rightFixed;
    left = Math.max(layout.nonLeft, left);
    right = Math.min(layout.nonRight, right);
    if (right - left < 64) {
      if (drag.part === "left") left = right - 64;
      else right = left + 64;
    }
    const rx = (right - left) / 2;
    const cx = Math.min(layout.nonRight - rx, Math.max(layout.nonLeft + rx, (left + right) / 2));
    topic.w = rx / layout.nonW;
    topic.x = Math.min(1, Math.max(0, xAt(cx)));
  }
  syncTopicFields(topic);
  paint();
}, { passive: false });

function endDrag() {
  if (!drag) return;
  drag = null;
  canvas.style.cursor = "default";
  persist();
  paint();
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

document.getElementById("lang-en").addEventListener("click", () => setLang("en"));
document.getElementById("lang-ja").addEventListener("click", () => setLang("ja"));

new ResizeObserver(() => paint()).observe(stage);

if (new URLSearchParams(location.search).has("test")) {
  window.__pendulum = {
    get state() { return state; },
    plottedRows,
    positionAtAge,
    get layout() { return layout; },
  };
}

boot();
