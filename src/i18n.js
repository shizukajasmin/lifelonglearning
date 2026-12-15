export const LANG_KEY = "lifelong-pendulum-lang";

const copy = {
  ja: {
    title: "生涯学習の振り子",
    description: "学校の学びと、学校の外の学びを、年齢ごとに並べる振り子です。",
    lifelong: "生涯学習",
    formal: "フォーマル",
    nonformal: "ノンフォーマル",
    formalJa: "フォーマル・エデュケーション",
    formalEn: "Formal Education",
    nonformalJa: "ノンフォーマル・エデュケーション",
    nonformalEn: "Non Formal Education (NFE)",
    hobbies: "趣味・社会的な経験",
    hobbiesEn: "hobbies, social experiences",
    from: "から",
    to: "まで",
    add: "追加",
    remove: "削除",
    play: "再生",
    pause: "停止",
    save: "画像を保存",
    share: "リンクをコピー",
    copied: "コピーしました",
    example: "ジャスミンの例",
    note: "メモ",
    topic: "話題",
    topicStart: "はじめの年齢",
    topicEnd: "おわりの年齢",
    form: "学びの一覧",
    map: "振り子",
    chart: "フォーマルとノンフォーマルのあいだを揺れる振り子",
    age: (n) => `${n}歳`,
    ageOption: (n) => `${n}歳`,
    rowLabel: (n) => `${n}歳の学び`,
    noteLabel: (n) => `${n}歳のメモ`,
    englishFirst: false,
  },
  en: {
    title: "Lifelong learning, a pendulum",
    description: "A pendulum for the learning that happens at school, and the learning that happens outside it.",
    lifelong: "Lifelong learning",
    formal: "Formal",
    nonformal: "Non-formal",
    formalJa: "フォーマル・エデュケーション",
    formalEn: "Formal Education",
    nonformalJa: "ノンフォーマル・エデュケーション",
    nonformalEn: "Non Formal Education (NFE)",
    hobbies: "Hobbies & social experiences",
    hobbiesEn: "趣味・社会的な経験",
    from: "from",
    to: "to",
    add: "Add",
    remove: "Remove",
    play: "Play",
    pause: "Pause",
    save: "Save image",
    share: "Copy link",
    copied: "Copied",
    example: "Jasmin’s example",
    note: "note",
    topic: "Topic",
    topicStart: "Starting age",
    topicEnd: "Ending age",
    form: "Your years",
    map: "Pendulum",
    chart: "A pendulum swinging between formal and non-formal learning",
    age: (n) => `Age ${n}`,
    ageOption: (n) => String(n),
    rowLabel: (n) => `Learning at age ${n}`,
    noteLabel: (n) => `Note at age ${n}`,
    englishFirst: true,
  },
};

const samples = {
  yoga: { ja: "ヨガ", en: "Yoga" },
  fashion: { ja: "ファッション", en: "Fashion" },
  art: { ja: "アート", en: "Art" },
  film: { ja: "映画", en: "Film" },
  internship: { ja: "インターン", en: "Internships" },
};

export function normalizeLang(value) {
  return value === "en" ? "en" : "ja";
}

export function t(lang, key) {
  return copy[normalizeLang(lang)][key];
}

export function topicLabel(topic, lang) {
  const language = normalizeLang(lang);
  if (topic.sample && !topic.custom && samples[topic.sample]) return samples[topic.sample][language];
  return topic.text || "";
}
