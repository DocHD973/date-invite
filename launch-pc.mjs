// Запуск сайта на ПК в отдельном окне, меньшем чем весь экран.
// 1) поднимает локальный сервер (если ещё не запущен);
// 2) открывает сайт в режиме приложения Edge/Chrome в окне 480×860.
// Запуск: npm run pc  или двойной клик по start-pc.cmd

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const URL_SITE = "http://127.0.0.1:4173/";
const WINDOW_SIZE = process.env.INVITE_WINDOW_SIZE || "480,860";

async function serverAlive() {
  try {
    const res = await fetch(URL_SITE, { signal: AbortSignal.timeout(1200) });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await serverAlive()) return;
  const child = spawn(process.execPath, [path.join(root, "server.mjs")], {
    cwd: root,
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (await serverAlive()) return;
  }
  throw new Error("Не удалось запустить локальный сервер на http://127.0.0.1:4173/");
}

function findBrowser() {
  const pf = process.env.ProgramFiles || "C:\\Program Files";
  const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
  const local = process.env.LOCALAPPDATA || "";
  const candidates = [
    path.join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(pf, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(pf86, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(local, "Google", "Chrome", "Application", "chrome.exe"),
  ];
  return candidates.find((file) => file && fs.existsSync(file)) || null;
}

async function main() {
  await ensureServer();
  const browser = findBrowser();

  if (browser) {
    const args = [
      `--app=${URL_SITE}`,
      `--window-size=${WINDOW_SIZE}`,
      "--window-position=120,60",
      "--new-window",
      "--no-first-run",
      "--no-default-browser-check",
    ];
    const child = spawn(browser, args, { detached: true, stdio: "ignore" });
    child.unref();
    console.log(`Сайт открыт в отдельном окне ${WINDOW_SIZE}: ${URL_SITE}`);
  } else {
    const child = spawn("cmd", ["/c", "start", "", URL_SITE], { detached: true, stdio: "ignore" });
    child.unref();
    console.log(`Браузер Edge/Chrome не найден — открываю в браузере по умолчанию: ${URL_SITE}`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
