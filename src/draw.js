import { t, topicLabel } from "./i18n.js";
import { NONFORMAL, assignLanes, plottedRows, swingX } from "./model.js";

const MIN_RX = 32;
const LABEL_GUTTER = 30;
const AGE_COL = 22;
const FORMAL_SWING = 56;

const PAPER = "#f3efe6";
const INK = "#1c1b19";
const MUTED = "#6f6a62";
const CLAY = "#9a4e3c";
const MINCHO = '"Noto Serif JP", "EB Garamond", serif';
const SERIF = '"EB Garamond", "Noto Serif JP", serif';

const COPY = {
  lifelong: "生涯学習",
  formalJa: "フォーマル・エデュケーション",
  formalEn: "Formal Education",
  nonformalJa: "ノンフォーマル・エデュケーション",
  nonformalEn: "Non Formal Education (NFE)",
  universal: "universal",
  local: "local",
  circleJa: "趣味・社会的な経験",
  circleEn: "hobbies, social experiences",
};

function font(size, { italic = false, latin = false, weight = 500 } = {}) {
  return `${italic ? "italic " : ""}${weight} ${size}px ${latin ? SERIF : MINCHO}`;
}

function fit(ctx, text, maxWidth, size, opts) {
  let next = size;
  ctx.font = font(next, opts);
  while (next > 8 && ctx.measureText(text).width > maxWidth) {
    next -= 0.5;
    ctx.font = font(next, opts);
  }
  return next;
}

export function render(ctx, width, height, state, view = {}) {
  const rows = plottedRows(state);
  const span = { min: 0, max: 80 };
  const lang = view.lang === "en" ? "en" : "ja";
  const padRight = Math.max(12, width * 0.02);
  const top = Math.max(64, height * 0.09);
  const bottom = width < 560 ? Math.max(118, height * 0.14) : Math.max(78, height * 0.09);
  const axisX = LABEL_GUTTER + AGE_COL + FORMAL_SWING;
  const plot = {
    x: axisX - FORMAL_SWING,
    y: top,
    w: Math.max(140, width - padRight - (axisX - FORMAL_SWING)),
    h: Math.max(180, height - top - bottom),
  };
  const formalShare = FORMAL_SWING / plot.w;
  const nonLeft = axisX;
  const nonRight = plot.x + plot.w - 6;
  const nonW = Math.max(40, nonRight - nonLeft);
  const u = Math.min(width, height) / 640;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const toPx = (value, x) => {
    const t = span.max === span.min ? 0.5 : (value - span.min) / (span.max - span.min);
    const xn = Math.max(-1, Math.min(1, x));
    const frac = xn < 0 ? formalShare * (1 + xn) : formalShare + (1 - formalShare) * xn;
    return {
      x: plot.x + frac * plot.w,
      y: plot.y + (1 - t) * plot.h,
    };
  };
  const xAt = (px) => {
    const frac = (px - plot.x) / plot.w;
    if (frac <= formalShare) return frac / formalShare - 1;
    return (frac - formalShare) / (1 - formalShare);
  };
  const ageAt = (py) => {
    const ty = 1 - (py - plot.y) / plot.h;
    return span.min + ty * (span.max - span.min);
  };

  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = font(22 * Math.max(u, 0.85), { weight: 500 });
  ctx.fillText(t(lang, "lifelong"), width / 2, 12);

  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  fit(ctx, COPY.universal, FORMAL_SWING + AGE_COL - 4, 13, { italic: true, latin: true, weight: 500 });
  ctx.fillStyle = INK;
  ctx.fillText(COPY.universal, axisX - 8, plot.y - 14);
  ctx.textAlign = "right";
  fit(ctx, COPY.local, plot.w * 0.28, 13 * Math.max(u, 0.9), { italic: true, latin: true, weight: 500 });
  ctx.fillText(COPY.local, width - padRight, plot.y - 14);
  drawCircleLegend(ctx, width, padRight, plot, toPx, lang);

  const originX = toPx(span.min, 0).x;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(originX, plot.y + plot.h);
  ctx.lineTo(originX, plot.y + 2);
  ctx.moveTo(originX, plot.y + 2);
  ctx.lineTo(originX - 4, plot.y + 10);
  ctx.moveTo(originX, plot.y + 2);
  ctx.lineTo(originX + 4, plot.y + 10);
  ctx.moveTo(plot.x, plot.y + plot.h);
  ctx.lineTo(plot.x + plot.w - 10, plot.y + plot.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(plot.x + plot.w - 2, plot.y + plot.h);
  ctx.lineTo(plot.x + plot.w - 12, plot.y + plot.h - 4);
  ctx.moveTo(plot.x + plot.w - 2, plot.y + plot.h);
  ctx.lineTo(plot.x + plot.w - 12, plot.y + plot.h + 4);
  ctx.stroke();

  ctx.fillStyle = MUTED;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.font = font(12, { latin: true, weight: 400 });
  const step = state.unit === "year" ? (span.max - span.min > 40 ? 10 : 5) : 10;
  const firstTick = Math.ceil(span.min / step) * step;
  for (let tick = firstTick; tick <= span.max; tick += step) {
    const p = toPx(tick, 0);
    ctx.strokeStyle = "#3f3b36";
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y);
    ctx.lineTo(p.x + 4, p.y);
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.fillText(String(tick), originX - 7, p.y);
  }

  const circles = placeCircles(plot, toPx, state.topics || [], { nonLeft, nonRight, nonW, lang });
  drawCircles(ctx, plot, circles);

  const limit = view.cursor == null ? (rows.at(-1)?.age ?? span.min) : view.cursor;
  if (rows.length > 1) {
    ctx.beginPath();
    const start = toPx(rows[0].age, swingX(rows[0].kind));
    ctx.moveTo(start.x, start.y);
    for (let i = 1; i < rows.length; i += 1) {
      const next = rows[i];
      if (next.age <= limit) {
        const p = toPx(next.age, swingX(next.kind));
        ctx.lineTo(p.x, p.y);
        continue;
      }
      const prev = rows[i - 1];
      const spanYears = next.age - prev.age || 1;
      const t = Math.max(0, Math.min(1, (limit - prev.age) / spanYears));
      const x = swingX(prev.kind) + (swingX(next.kind) - swingX(prev.kind)) * t;
      const p = toPx(limit, x);
      ctx.lineTo(p.x, p.y);
      break;
    }
    ctx.strokeStyle = view.cursor == null ? "rgba(63,59,54,0.55)" : "rgba(28,27,25,0.82)";
    ctx.stroke();
  }

  for (const row of rows) {
    if (view.cursor != null && row.age > view.cursor + 0.01) continue;
    const p = toPx(row.age, swingX(row.kind));
    ctx.beginPath();
    ctx.arc(p.x, p.y, row.kind === NONFORMAL ? 3.3 : 3.3, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    const label = row.note || "";
    ctx.font = font(13, { weight: 500 });
    ctx.textBaseline = "bottom";
    if (label) {
      const side = row.kind === NONFORMAL ? "right" : "left";
      ctx.textAlign = side === "right" ? "left" : "right";
      const x = side === "right" ? p.x + 8 : p.x - 8;
      const room = side === "right" ? plot.x + plot.w - x : x - plot.x;
      fit(ctx, label, Math.max(36, room), 13, { weight: 500 });
      ctx.fillStyle = INK;
      ctx.fillText(label, x, p.y - 6);
    }
  }

  if (view.rig) {
    const pivot = toPx(span.max, 0);
    const bob = toPx(view.rig.value, view.rig.x);
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(bob.x, bob.y);
    ctx.strokeStyle = "rgba(28,27,25,0.6)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bob.x, bob.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = CLAY;
    ctx.fill();
  }

  drawFormalLabels(ctx, plot, lang);
  const footerY = plot.y + plot.h + 16;
  const full = nonW;
  const englishFirst = Boolean(t(lang, "englishFirst"));
  const nonPair = englishFirst
    ? [t(lang, "nonformalEn"), t(lang, "nonformalJa"), true, false]
    : [t(lang, "nonformalJa"), t(lang, "nonformalEn"), false, true];
  drawPole(ctx, width - padRight, footerY, Math.min(full, 280), "right", nonPair);
  return { plot, span, circles, nonLeft, nonRight, nonW, xAt, ageAt };
}

function placeCircles(plot, toPx, topics, bounds) {
  const { nonLeft, nonRight, nonW, lang } = bounds;
  const placed = assignLanes(topics);
  const laneCount = placed.reduce((max, topic) => Math.max(max, topic.lane + 1), 1);
  const desired = Math.min(52, Math.max(MIN_RX, nonW * 0.16));
  const slot = nonW / Math.max(1, laneCount);
  const circles = placed.map((topic) => {
    const top = toPx(topic.to, 0).y;
    const bottom = toPx(topic.from, 0).y;
    const ry = Math.max(6, Math.abs(bottom - top) / 2);
    const autoRx = Math.max(MIN_RX, Math.min(desired, slot / 2 - 8));
    const rx = topic.w == null ? autoRx : Math.max(MIN_RX, Math.min(nonW * 0.48, topic.w * nonW));
    const autoCx = nonLeft + slot / 2 + topic.lane * slot;
    let cx = topic.x == null ? autoCx : toPx(0, topic.x).x;
    cx = Math.min(nonRight - rx, Math.max(nonLeft + rx, cx));
    return {
      ...topic,
      label: topicLabel(topic, lang),
      cx,
      cy: (top + bottom) / 2,
      rx,
      ry,
    };
  });
  for (const circle of circles) {
    circle.overlap = circles.some((other) => other !== circle && ellipsesOverlap(circle, other));
  }
  return circles;
}

function ellipsesOverlap(a, b) {
  const nx = (a.cx - b.cx) / (a.rx + b.rx);
  const ny = (a.cy - b.cy) / (a.ry + b.ry);
  return nx * nx + ny * ny < 0.92;
}

function drawCircles(ctx, plot, circles) {
  ctx.save();
  for (const circle of circles) {
    ctx.beginPath();
    ctx.ellipse(circle.cx, circle.cy, circle.rx, circle.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = circle.overlap ? "rgba(243, 239, 230, 0.55)" : "rgba(243, 239, 230, 0.88)";
    ctx.strokeStyle = circle.overlap ? "rgba(63, 59, 54, 0.55)" : "rgba(63, 59, 54, 0.9)";
    ctx.lineWidth = 1.25;
    ctx.fill();
    ctx.stroke();
    if (circle.ry > 14) {
      ctx.beginPath();
      ctx.ellipse(circle.cx, circle.cy, Math.max(4, circle.rx - 5), Math.max(4, circle.ry - 5), 0, 0, Math.PI * 2);
      ctx.strokeStyle = circle.overlap ? "rgba(63, 59, 54, 0.28)" : "rgba(63, 59, 54, 0.35)";
      ctx.stroke();
    }
    drawTopicLabel(ctx, plot, circle);
  }
  ctx.restore();
}

function drawTopicLabel(ctx, plot, circle) {
  ctx.save();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = circle.label || "";
  const size = fit(ctx, label, circle.rx * 1.7, 13, { weight: 500 });
  ctx.font = font(size, { weight: 500 });
  if (circle.ry >= size + 4) {
    ctx.fillText(label, circle.cx, circle.cy);
  } else {
    ctx.textAlign = "left";
    const x = circle.cx + circle.rx + 6;
    fit(ctx, label, Math.max(36, plot.x + plot.w - x), 12, { weight: 500 });
    ctx.fillText(label, x, circle.cy);
  }
  ctx.restore();
}

export function hitTopic(circles, px, py) {
  for (let index = circles.length - 1; index >= 0; index -= 1) {
    const circle = circles[index];
    const nx = (px - circle.cx) / circle.rx;
    const ny = (py - circle.cy) / Math.max(circle.ry, 1);
    if (nx * nx + ny * ny > 1.12) continue;
    const edgeY = Math.min(14, Math.max(8, circle.ry * 0.32));
    const edgeX = Math.min(16, Math.max(10, circle.rx * 0.28));
    const fromTop = py - (circle.cy - circle.ry);
    const fromBottom = circle.cy + circle.ry - py;
    const fromLeft = px - (circle.cx - circle.rx);
    const fromRight = circle.cx + circle.rx - px;
    const vertical = circle.ry > 22 && (fromTop <= edgeY || fromBottom <= edgeY);
    const horizontal = fromLeft <= edgeX || fromRight <= edgeX;
    if (horizontal && (!vertical || Math.min(fromLeft, fromRight) <= Math.min(fromTop, fromBottom))) {
      return { ...circle, part: fromLeft <= fromRight ? "left" : "right" };
    }
    if (circle.ry > 22 && fromTop <= edgeY) return { ...circle, part: "top" };
    if (circle.ry > 22 && fromBottom <= edgeY) return { ...circle, part: "bottom" };
    return { ...circle, part: "body" };
  }
  return null;
}

function drawFormalLabels(ctx, plot, lang) {
  const englishFirst = Boolean(t(lang, "englishFirst"));
  const primary = englishFirst ? t(lang, "formalEn") : t(lang, "formalJa");
  const secondary = englishFirst ? t(lang, "formalJa") : t(lang, "formalEn");
  const maxLen = plot.h * 0.42;
  const y = plot.y + plot.h - 8;
  ctx.save();
  ctx.fillStyle = INK;
  drawUpward(ctx, primary, 11, y, maxLen, 12, { weight: 500, latin: englishFirst, italic: englishFirst });
  ctx.fillStyle = MUTED;
  drawUpward(ctx, secondary, 23, y, maxLen, 11, { weight: 500, latin: !englishFirst, italic: !englishFirst });
  ctx.restore();
}

function drawUpward(ctx, text, x, y, maxLen, size, opts) {
  fit(ctx, text, maxLen, size, opts);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawCircleLegend(ctx, width, padX, plot, toPx, lang) {
  const anchorX = width - padX;
  const y = toPx(66, 0).y;
  const swingRight = toPx(66, 0.62).x;
  const maxWidth = Math.max(64, anchorX - swingRight - 12);
  const englishFirst = Boolean(t(lang, "englishFirst"));
  ctx.save();
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = INK;
  fit(ctx, t(lang, "hobbies"), maxWidth, 13, { weight: 500, latin: englishFirst, italic: englishFirst });
  ctx.fillText(t(lang, "hobbies"), anchorX, y);
  ctx.fillStyle = MUTED;
  fit(ctx, t(lang, "hobbiesEn"), maxWidth, 11, { weight: 500, latin: !englishFirst, italic: !englishFirst });
  ctx.fillText(t(lang, "hobbiesEn"), anchorX, y + 17);
  ctx.restore();
}

function drawPole(ctx, x, y, maxWidth, align, pair) {
  const [primary, secondary, primaryLatin, secondaryLatin] = pair;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.fillStyle = INK;
  fit(ctx, primary, maxWidth, 14, { weight: 500, latin: primaryLatin, italic: primaryLatin });
  ctx.fillText(primary, x, y);
  ctx.fillStyle = MUTED;
  fit(ctx, secondary, maxWidth, 11, { weight: 500, latin: secondaryLatin, italic: secondaryLatin });
  ctx.fillText(secondary, x, y + 18);
}
