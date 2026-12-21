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
  assert.ok(Array.isArray(config.photos) && config.photos.length > 0, "нужен хотя бы один фото-путь");
  for (const photo of config.photos) {
    const rel = photo.replace(/^\.\//, "").replace(/^\//, "");
    assert.ok(exists(rel), `фото не найдено: ${photo}`);
  }
  assert.ok(Array.isArray(config.dates) && config.dates.length > 0, "нужен хотя бы один вариант даты");
  assert.ok(Array.isArray(config.places) && config.places.length > 0, "нужен хотя бы один вариант места");
  for (const d of config.dates) {
    assert.ok(d.id && d.label, "у даты должны быть id и label");
  }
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
});

test("style.css учитывает iPhone safe-area и отсутствие горизонтального скролла", () => {
  const css = read("style.css");
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x\s*:\s*hidden/);
  assert.match(css, /@media/);
});

test("server.mjs — статический сервер без внешних зависимостей", () => {
  const srv = read("server.mjs");
  assert.match(srv, /node:http/);
  assert.doesNotMatch(srv, /from\s+["'](?!node:)/);
});
