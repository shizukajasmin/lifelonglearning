# Lifelong learning pendulum

A page for mapping formal and non-formal learning from age 0 to 80 as a pendulum. Circles mark hobbies and social experiences. The page is in English and Japanese. What you type stays in this browser.

Live: https://lifelong-pendulum.apps.grok.bot

## Run locally

There is no build step. The page uses ES modules, so open it through a local server rather than as a file.

```bash
python3 -m http.server 8765
```

Then open http://127.0.0.1:8765

```bash
node --test test/model.test.mjs
```

# 生涯学習の振り子

0歳から80歳まで、フォーマルな学びとノンフォーマルな学びを振り子として見るページです。円は趣味や社会的な経験です。英語と日本語を切り替えられます。入力した内容はこのブラウザの中だけに残ります。

公開ページ: https://lifelong-pendulum.apps.grok.bot

## 手元で開く

ビルドは不要です。ES modules を使うので、ファイルを直接開かず、ローカルサーバーで開いてください。

```bash
python3 -m http.server 8765
```

ブラウザで http://127.0.0.1:8765 を開きます。

```bash
node --test test/model.test.mjs
```
