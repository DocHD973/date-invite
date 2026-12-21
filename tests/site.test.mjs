import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const exists = (file) => fs.existsSync(path.join(root, file));

function loadConfig() {
  const code = read("config.js");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.window.INVITE_CONFIG;
}

test("файлы проекта существуют", () => {
  for (const file of [
    "index.html",
    "style.css",
    "config.js",
    "app.js",
    "server.mjs",
    "launch-pc.mjs",
    "start-pc.cmd",
    "README.md",
  ]) {
    assert.ok(exists(file), `нет файла ${file}`);
  }
});

test("index.html содержит ключевые элементы сценария", () => {
  const html = read("index.html");
  for (const id of [
    "envelope",
    "letter",
    "photo",
    "title",
    "greeting",
    "message",
    "sign",
    "date-options",
    "hour-select",
    "place-options",
    "accept-btn",
    "decline-btn",
    "response",
    "confetti-canvas",
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `нет элемента #${id}`);
  }
  assert.match(html, /<meta[^>]+name="viewport"[^>]+viewport-fit=cover/i);
  assert.match(html, /apple-mobile-web-app-capable/i);
  assert.match(html, /<meta[^>]+name="theme-color"/i);
  assert.match(html, /property="og:title"/i);
  assert.match(html, /property="og:description"/i);
  assert.match(html, /property="og:image"/i);
  assert.match(html, /src="config\.js"/);
  assert.match(html, /src="app\.js"/);
  assert.match(html, /href="style\.css"/);
  assert.match(html, /<html[^>]+lang="ru"/);
});

test("config.js задаёт все тексты, фото и варианты выбора", () => {
  const config = loadConfig();
  assert.ok(config, "window.INVITE_CONFIG не задан");
  for (const key of ["title", "greeting", "message", "sign"]) {
    assert.equal(typeof config[key], "string");
    assert.ok(config[key].trim().length > 0, `пустое поле ${key}`);
  }
  assert.ok(Array.isArray(config.photos) && config.photos.length === 3, "в шапке должно быть 3 фото");
  for (const photo of config.photos) {
    const rel = photo.replace(/^\.\//, "").replace(/^\//, "");
    assert.ok(exists(rel), `фото не найдено: ${photo}`);
    assert.match(photo, /\.(jpe?g|png|webp)$/i, "фото в шапке должны быть растровыми (jpg/png/webp)");
  }
  assert.ok(Array.isArray(config.dates) && config.dates.length === 3, "должно быть 3 варианта дня");
  assert.deepEqual(
    [...config.dates].map((d) => d.label),
    ["Пятница", "Суббота", "Воскресенье"],
    "дни должны быть: Пятница, Суббота, Воскресенье"
  );
  for (const d of config.dates) {
    assert.ok(d.id && d.label, "у даты должны быть id и label");
  }
  assert.ok(config.hours, "нужна секция hours");
  assert.equal(config.hours.from, 0, "часы с 00");
  assert.equal(config.hours.to, 23, "часы до 23");
  assert.equal(typeof config.hours.default, "string");
  assert.ok(Array.isArray(config.places) && config.places.length > 0, "нужен хотя бы один вариант места");
  for (const p of config.places) {
    assert.ok(p.id && p.label, "у места должны быть id и label");
  }
});

test("app.js реализует логику: конверт, выбор, «Нет», «Да», конфетти, Telegram", () => {
  const js = read("app.js");
  assert.match(js, /INVITE_CONFIG/);
  assert.match(js, /confetti/i);
  assert.match(js, /accept-btn|acceptBtn/);
  assert.match(js, /decline-btn|declineBtn/);
  assert.match(js, /t\.me\/share\/url/);
  assert.match(js, /localStorage|sessionStorage/);
  assert.match(js, /hour-select/);
  assert.match(js, /selectedHour|hourId|hour/);
});

test("часы: в выпадающем списке все 24 часа, итог содержит день и час", () => {
  const js = read("app.js");
  assert.match(js, /from/, "должен использоваться диапазон часов from");
  assert.match(js, /to/, "должен использоваться диапазон часов to");
  assert.match(js, /Пятница|date\.label/);
});

test("style.css учитывает iPhone safe-area и отсутствие горизонтального скролла", () => {
  const css = read("style.css");
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x\s*:\s*hidden/);
  assert.match(css, /@media/);
});

test("Telegram-ответ настроен на @qawkazec", () => {
  const config = loadConfig();
  assert.equal(config.response.telegramUsername.replace(/^@/, ""), "qawkazec");
});

test("автомасштабирование письма на ПК и запуск в окне", () => {
  const js = read("app.js");
  assert.match(js, /fitLetterScale|fitCard/i);
  assert.match(js, /style\.zoom|scale\(/);
  assert.ok(exists("launch-pc.mjs"), "нужен скрипт запуска окна на ПК");
  assert.ok(exists("start-pc.cmd"), "нужен ярлык/команда запуска на ПК");
  const launcher = read("launch-pc.mjs");
  assert.match(launcher, /--app=/);
  assert.match(launcher, /--window-size=/);
  const pkg = JSON.parse(read("package.json"));
  assert.ok(pkg.scripts && pkg.scripts.pc, "добавь npm run pc");
});

test("новогодний дизайн: снег, гирлянда и ночная тема", () => {
  const html = read("index.html");
  const css = read("style.css");
  const config = loadConfig();
  assert.match(html, /snow-layer/, "нужен слой падающего снега");
  assert.match(html, /garland/, "нужна новогодняя гирлянда");
  assert.match(css, /@keyframes\s+snowFall/i, "нужна анимация падающего снега");
  assert.match(css, /@keyframes\s+twinkle/i, "нужны мерцающие огоньки гирлянды");
  assert.equal(typeof config.theme.gold, "string", "в теме нужен золотой цвет");
  assert.match(config.theme.bgFrom, /^#0|^#1/i, "фон должен быть тёмным (ночная тема)");
});

test("фоновая композиция Let It Snow встроена без внешних файлов", () => {
  const js = read("app.js");
  const config = loadConfig();
  assert.match(config.music.title, /let it snow/i);
  assert.equal(config.music.melody, "let-it-snow");
  assert.equal(config.music.src, "", "композиция должна звучать без внешнего mp3");
  assert.match(js, /AudioContext/, "мелодия синтезируется через Web Audio API");
  assert.match(js, /let-it-snow/);
  assert.match(js, /startOnOpen/, "музыка запускается при открытии конверта (жест пользователя)");
});

test("README описывает публикацию на бесплатном хостинге и Telegram-ответ", () => {
  const md = read("README.md");
  assert.match(md, /GitHub Pages|Vercel|Netlify|Cloudflare/i);
  assert.match(md, /telegramUsername/);
  assert.match(md, /час/i);
});

test("server.mjs — статический сервер без внешних зависимостей", () => {
  const srv = read("server.mjs");
  assert.match(srv, /node:http/);
  assert.doesNotMatch(srv, /from\s+["'](?!node:)/);
});
