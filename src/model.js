export const FORMAL = "formal";
export const NONFORMAL = "nonformal";
export const STORAGE_KEY = "lifelong-pendulum-v3";
export const NOTE_MAX = 24;
export const HOBBY_MAX = 18;
export const MAX_TOPICS = 12;
export const AGES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];

let seq = 0;

export function uid() {
  seq += 1;
  return `t${seq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmpty() {
  return {
    rows: AGES.map((age) => ({ age, kind: null, note: "" })),
    topics: [],
  };
}

export function exampleState() {
  const state = createEmpty();
  const formal = new Set([0, 5, 10, 15, 20, 25, 40]);
  const nonformal = new Set([30, 50, 60, 70]);
  for (const row of state.rows) {
    if (formal.has(row.age)) row.kind = FORMAL;
    if (nonformal.has(row.age)) row.kind = NONFORMAL;
  }
  state.topics = [
    { id: uid(), sample: "yoga", text: "", custom: false, from: 40, to: 50, x: null },
    { id: uid(), sample: "fashion", text: "", custom: false, from: 50, to: 60, x: null },
    { id: uid(), sample: "art", text: "", custom: false, from: 40, to: 55, x: null },
    { id: uid(), sample: "film", text: "", custom: false, from: 45, to: 60, x: null },
    { id: uid(), sample: "internship", text: "", custom: false, from: 40, to: 45, x: null },
  ];
  return state;
}

export function snapAge(age) {
  const snapped = Math.round(Number(age) / 5) * 5;
  if (!Number.isFinite(snapped)) return 40;
  return Math.min(80, Math.max(0, snapped));
}

export function topicSpan(topic) {
  let from = snapAge(topic.from);
  let to = snapAge(topic.to);
  if (to <= from) to = Math.min(80, from + 5);
  if (to <= from) from = Math.max(0, to - 5);
  return { from, to };
}

export function assignLanes(topics) {
  const lanes = [];
  return topics.map((topic) => {
    const span = topicSpan(topic);
    let lane = 0;
    while ((lanes[lane] || []).some((other) => span.from < other.to && other.from < span.to)) lane += 1;
    (lanes[lane] ||= []).push({ from: span.from, to: span.to });
    return { ...topic, from: span.from, to: span.to, lane };
  });
}

export function sanitizeText(value, max, { trim = true } = {}) {
  if (typeof value !== "string") return "";
  let text = value.replace(/[\u0000-\u001F\u007F]/g, "");
  if (trim) text = text.trim();
  return text.slice(0, max);
}

export function plottedRows(state) {
  return state.rows.filter((row) => row.kind === FORMAL || row.kind === NONFORMAL);
}

export function swingX(kind) {
  return kind === NONFORMAL ? 0.62 : -0.62;
}

export function positionAtAge(rows, age) {
  if (!rows.length) return null;
  if (rows.length === 1 || age <= rows[0].age) return { value: rows[0].age, x: swingX(rows[0].kind) };
  const last = rows[rows.length - 1];
  if (age >= last.age) return { value: last.age, x: swingX(last.kind) };
  for (let i = 1; i < rows.length; i += 1) {
    const next = rows[i];
    if (age <= next.age) {
      const prev = rows[i - 1];
      const span = next.age - prev.age || 1;
      const t = (age - prev.age) / span;
      const x = swingX(prev.kind) + (swingX(next.kind) - swingX(prev.kind)) * t;
      return { value: age, x };
    }
  }
  return { value: last.age, x: swingX(last.kind) };
}

export function animationSeconds(rows) {
  if (rows.length < 2) return 2;
  const span = rows[rows.length - 1].age - rows[0].age;
  return Math.min(9, Math.max(4.5, span * 0.09));
}

function kindCode(kind) {
  if (kind === NONFORMAL) return 1;
  if (kind === FORMAL) return 0;
  return null;
}

export function compactState(state) {
  return {
    v: 4,
    rows: state.rows.map((row) => (row.note ? [kindCode(row.kind), row.note] : [kindCode(row.kind)])),
    topics: (state.topics || []).slice(0, MAX_TOPICS).map((topic) => {
      const span = topicSpan(topic);
      return [
        topic.custom ? topic.text : "",
        span.from,
        span.to,
        topic.x == null ? null : Math.round(topic.x * 1000) / 1000,
        topic.sample || null,
        topic.custom ? 1 : 0,
        topic.w == null ? null : Math.round(topic.w * 1000) / 1000,
      ];
    }),
  };
}

function readRows(state, rawRows) {
  state.rows.forEach((row, index) => {
    const item = rawRows[index];
    if (!Array.isArray(item)) return;
    if (item[0] === 1) row.kind = NONFORMAL;
    else if (item[0] === 0) row.kind = FORMAL;
    else row.kind = null;
    row.note = sanitizeText(typeof item[1] === "string" ? item[1] : "", NOTE_MAX);
  });
}

export function expandState(raw) {
  if (!raw || !Array.isArray(raw.rows)) return null;
  const state = createEmpty();
  readRows(state, raw.rows);
  if (raw.v === 4 && Array.isArray(raw.topics)) {
    state.topics = raw.topics.slice(0, MAX_TOPICS).map(readTopic).filter(Boolean);
    return state;
  }
  if (raw.v === 3 && Array.isArray(raw.hobbies)) {
    const from = Array.isArray(raw.circle) ? snapAge(raw.circle[0]) : 40;
    const to = Array.isArray(raw.circle) ? snapAge(raw.circle[1]) : 60;
    state.topics = raw.hobbies
      .filter((word) => typeof word === "string")
      .map((word) => sanitizeText(word, HOBBY_MAX))
      .filter(Boolean)
      .slice(0, MAX_TOPICS)
      .map((text) => ({ id: uid(), text, from, to, x: null }));
    return state;
  }
  if (raw.v !== 4 && raw.v !== 3) return null;
  return state;
}

function readTopic(item) {
  if (!Array.isArray(item)) return null;
  const text = sanitizeText(typeof item[0] === "string" ? item[0] : "", HOBBY_MAX);
  const sample = typeof item[4] === "string" ? item[4] : null;
  const custom = item[5] === 1 || (!sample && Boolean(text));
  if (!text && !sample) return null;
  const x = item[3] == null || item[3] === "" ? null : Math.min(1, Math.max(-1, Number(item[3])));
  const w = item[6] == null || item[6] === "" ? null : Number(item[6]);
  return {
    id: uid(),
    text,
    sample,
    custom,
    from: snapAge(item[1]),
    to: snapAge(item[2]),
    x: Number.isFinite(x) ? x : null,
    w: Number.isFinite(w) ? Math.min(0.48, Math.max(0.08, w)) : null,
  };
}

export function encodeShare(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(compactState(state)));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  const base = btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
  return `v4.${base}`;
}

export function decodeShare(hash) {
  try {
    let text = hash.startsWith("#") ? hash.slice(1) : hash;
    const version = text.startsWith("v4.") ? "v4." : text.startsWith("v3.") ? "v3." : "";
    if (!version) return null;
    text = text.slice(version.length);
    if (!text || text.length > 8000) return null;
    const pad = text.length % 4 === 0 ? "" : "=".repeat(4 - (text.length % 4));
    const base = text.replaceAll("-", "+").replaceAll("_", "/") + pad;
    const binary = atob(base);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return expandState(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
