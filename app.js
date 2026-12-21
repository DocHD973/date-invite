/* ============================================================
   Логика приглашения: конверт → письмо → выбор → ответ.
   Все тексты, фото и настройки берутся из window.INVITE_CONFIG.
   ============================================================ */

(function () {
  "use strict";

  const cfg = window.INVITE_CONFIG;
  if (!cfg) {
    console.error("INVITE_CONFIG не найден: проверь config.js");
    return;
  }

  const $ = (id) => document.getElementById(id);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Безопасное хранилище сессии ----------
  const store = {
    get(key, fallback) {
      try {
        const value = window.sessionStorage.getItem("invite:" + key);
        return value === null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.sessionStorage.setItem("invite:" + key, JSON.stringify(value));
      } catch {
        /* приватный режим — просто не сохраняем */
      }
    },
  };

  // ---------- Применяем тему ----------
  function applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement.style;
    const map = {
      accent: "--accent",
      accentDark: "--accent-dark",
      accentSoft: "--accent-soft",
      bgFrom: "--bg-from",
      bgTo: "--bg-to",
      ink: "--ink",
      paper: "--paper",
      gold: "--gold",
      goldSoft: "--gold-soft",
      snow: "--snow",
    };
    for (const [key, cssVar] of Object.entries(map)) {
      if (theme[key]) root.setProperty(cssVar, theme[key]);
    }
    if (theme.bgFrom) {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme.bgTo || theme.bgFrom);
    }
  }

  // ---------- Заполняем тексты ----------
  function paintTexts() {
    const t = cfg.texts || {};
    document.title = cfg.title || "Приглашение на свидание ❤";

    $("title").textContent = cfg.title || "";
    $("greeting").textContent = cfg.greeting || "";
    $("message").textContent = cfg.message || "";
    $("sign").textContent = cfg.sign || "";
    $("ny-label").textContent = t.newYearLabel || "С Новым годом!";
    $("envelope-hint").textContent = t.envelopeHint || "Нажми, чтобы открыть";
    $("date-title").textContent = t.chooseDate || "Когда тебе удобно?";
    $("hour-title").textContent = (cfg.hours && cfg.hours.label) || "Во сколько?";
    $("place-title").textContent = t.choosePlace || "Чем займёмся?";
    $("accept-btn").textContent = t.accept || "Да, с радостью ❤";
    $("decline-btn").textContent = t.no || "Нет";

    const r = cfg.response || {};
    $("response-title").textContent = r.acceptedTitle || "Ура! ❤";
    $("response-text").textContent = r.acceptedText || "";
    $("summary-title").textContent = r.summaryTitle || "Твой выбор:";

    // OG-теги для превью (мессенджеры читают статичный HTML, но браузеру тоже полезно)
    const setMeta = (selector, attr, value) => {
      const el = document.querySelector(selector);
      if (el && value) el.setAttribute(attr, value);
    };
    setMeta('meta[property="og:title"]', "content", cfg.title);
    setMeta('meta[property="og:description"]', "content", cfg.description || cfg.message);
    setMeta('meta[name="description"]', "content", cfg.description || cfg.message);
  }

  // ---------- Галерея фото ----------
  const photoState = { index: 0, list: Array.isArray(cfg.photos) ? cfg.photos.filter(Boolean) : [] };

  function renderPhoto(nextIndex, animate) {
    const list = photoState.list;
    if (!list.length) {
      $("photo-wrap").hidden = true;
      return;
    }
    const total = list.length;
    const index = ((nextIndex % total) + total) % total;
    photoState.index = index;

    const img = $("photo");
    const wrap = $("photo-wrap");
    const alt = (cfg.texts && cfg.texts.photoAlt) || "Наше фото";
    const updateOrientation = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      // Вертикальные фото показываем в более высокой рамке, чтобы не резать лица
      wrap.classList.toggle("is-portrait", img.naturalHeight > img.naturalWidth * 1.05);
      scheduleFit();
    };
    const applySrc = () => {
      img.src = list[index];
      img.alt = total > 1 ? `${alt} ${index + 1}` : alt;
      img.classList.remove("is-switching");
      if (img.complete) updateOrientation();
    };
    img.onload = updateOrientation;

    if (animate && !reducedMotion) {
      img.classList.add("is-switching");
      window.setTimeout(applySrc, 180);
    } else {
      applySrc();
    }

    // Точки-индикаторы
    const dots = $("photo-dots");
    dots.innerHTML = "";
    if (total > 1) {
      list.forEach((_, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "photo-dot" + (i === index ? " is-active" : "");
        dot.setAttribute("role", "tab");
        dot.setAttribute("aria-selected", i === index ? "true" : "false");
        dot.setAttribute("aria-label", `Фото ${i + 1} из ${total}`);
        dot.addEventListener("click", () => renderPhoto(i, true));
        dots.appendChild(dot);
      });
    }
    dots.hidden = total <= 1;

    const count = $("photo-count");
    count.textContent = `${index + 1} / ${total}`;
    count.hidden = total <= 1;
  }

  function initPhotoGestures() {
    const wrap = $("photo-wrap");
    let startX = 0;
    let startY = 0;
    let tracking = false;

    wrap.addEventListener(
      "touchstart",
      (e) => {
        if (photoState.list.length < 2 || e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      },
      { passive: true }
    );

    wrap.addEventListener(
      "touchend",
      (e) => {
        if (!tracking || photoState.list.length < 2) return;
        tracking = false;
        const touch = e.changedTouches[0];
        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          renderPhoto(photoState.index + (dx < 0 ? 1 : -1), true);
        }
      },
      { passive: true }
    );

    // Клик по фото (не по точке) перелистывает на десктопе
    wrap.addEventListener("click", (e) => {
      if (photoState.list.length < 2) return;
      if (e.target.closest(".photo-dot")) return;
      renderPhoto(photoState.index + 1, true);
    });
  }

  // ---------- Выбор даты и места ----------
  const selection = {
    dateId: null,
    hour: null,
    placeId: null,
  };

  // Список часов: 00:00 … 23:00 (диапазон задаётся в config.hours.from / to)
  function getHourList() {
    const cfgHours = cfg.hours || {};
    if (Array.isArray(cfgHours.options) && cfgHours.options.length) {
      return cfgHours.options.slice();
    }
    const from = Number.isFinite(Number(cfgHours.from)) ? Number(cfgHours.from) : 0;
    const to = Number.isFinite(Number(cfgHours.to)) ? Number(cfgHours.to) : 23;
    const list = [];
    for (let h = Math.min(from, to); h <= Math.max(from, to); h++) {
      list.push(String(h).padStart(2, "0") + ":00");
    }
    return list;
  }

  function renderOptions() {
    const dates = Array.isArray(cfg.dates) ? cfg.dates : [];
    const places = Array.isArray(cfg.places) ? cfg.places : [];
    const hours = getHourList();

    const savedDate = store.get("date", null);
    const savedHour = store.get("hour", null);
    const savedPlace = store.get("place", null);

    selection.dateId = dates.some((d) => d.id === savedDate) ? savedDate : dates[0] ? dates[0].id : null;
    const cfgDefaultHour = (cfg.hours && cfg.hours.default) || "19:00";
    selection.hour = hours.includes(savedHour)
      ? savedHour
      : hours.includes(cfgDefaultHour)
        ? cfgDefaultHour
        : hours[0] || null;
    selection.placeId = places.some((p) => p.id === savedPlace) ? savedPlace : places[0] ? places[0].id : null;

    const hourSelect = $("hour-select");
    hourSelect.innerHTML = "";
    hours.forEach((hour) => {
      const option = document.createElement("option");
      option.value = hour;
      option.textContent = hour;
      hourSelect.appendChild(option);
    });
    if (selection.hour) hourSelect.value = selection.hour;
    hourSelect.addEventListener("change", () => {
      selection.hour = hourSelect.value;
      store.set("hour", selection.hour);
    });

    const dateBox = $("date-options");
    dateBox.innerHTML = "";
    dates.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (item.id === selection.dateId ? " is-selected" : "");
      btn.textContent = item.label;
      btn.dataset.id = item.id;
      btn.setAttribute("aria-pressed", item.id === selection.dateId ? "true" : "false");
      btn.addEventListener("click", () => {
        selection.dateId = item.id;
        store.set("date", item.id);
        syncSelected(dateBox, item.id);
      });
      dateBox.appendChild(btn);
    });

    const placeBox = $("place-options");
    placeBox.innerHTML = "";
    places.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "place" + (item.id === selection.placeId ? " is-selected" : "");
      btn.dataset.id = item.id;
      btn.setAttribute("aria-pressed", item.id === selection.placeId ? "true" : "false");

      const emoji = document.createElement("span");
      emoji.className = "place-emoji";
      emoji.setAttribute("aria-hidden", "true");
      emoji.textContent = item.emoji || "❤";

      const label = document.createElement("span");
      label.className = "place-label";
      label.textContent = item.label;

      btn.append(emoji, label);
      btn.addEventListener("click", () => {
        selection.placeId = item.id;
        store.set("place", item.id);
        syncSelected(placeBox, item.id);
      });
      placeBox.appendChild(btn);
    });
  }

  function syncSelected(container, selectedId) {
    for (const el of container.children) {
      const isSelected = el.dataset.id === selectedId;
      el.classList.toggle("is-selected", isSelected);
      el.setAttribute("aria-pressed", isSelected ? "true" : "false");
    }
  }

  function getSelected() {
    const dates = Array.isArray(cfg.dates) ? cfg.dates : [];
    const places = Array.isArray(cfg.places) ? cfg.places : [];
    return {
      date: dates.find((d) => d.id === selection.dateId) || null,
      hour: selection.hour || null,
      place: places.find((p) => p.id === selection.placeId) || null,
    };
  }

  // ---------- Кнопка «Нет» ----------
  const declineState = { step: 0 };

  function initDeclineButton() {
    const btn = $("decline-btn");
    const variants = (cfg.texts && cfg.texts.noVariants) || ["Нет", "Точно нет?", "Подумай ещё раз 🙈"];
    const acceptBtn = $("accept-btn");

    const dodge = () => {
      if (reducedMotion) return;
      const parent = btn.parentElement;
      const parentWidth = parent ? parent.clientWidth : 320;
      const maxX = Math.max(18, Math.min(52, parentWidth * 0.13));
      const x = (Math.random() * 2 - 1) * maxX;
      const y = (Math.random() * 2 - 1) * 16;
      btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };

    const step = () => {
      declineState.step += 1;
      btn.textContent = variants[declineState.step % variants.length];
      dodge();

      // «Да» становится чуть заметнее с каждым отказом
      const scale = Math.min(1 + declineState.step * 0.035, 1.16);
      if (!reducedMotion) acceptBtn.style.transform = `scale(${scale.toFixed(3)})`;
    };

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      step();
    });

    // На десктопе кнопка убегает уже при наведении
    btn.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") step();
    });
  }

  // ---------- Конфетти ----------
  function launchConfetti() {
    const canvas = $("confetti-canvas");
    if (!canvas || reducedMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = [
      (cfg.theme && cfg.theme.accent) || "#cf4453",
      (cfg.theme && cfg.theme.gold) || "#f6c75a",
      (cfg.theme && cfg.theme.snow) || "#f3f8ff",
      "#ffffff",
      "#ff6b6b",
      "#6ec6ff",
      "#ffe9b0",
    ];

    const particles = Array.from({ length: 150 }, () => {
      const fromLeft = Math.random() < 0.5;
      return {
        x: fromLeft ? width * 0.12 : width * 0.88,
        y: height * (0.55 + Math.random() * 0.2),
        vx: (fromLeft ? 1 : -1) * (3.5 + Math.random() * 7),
        vy: -(7 + Math.random() * 9),
        size: 6 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.3,
        shape: Math.random() < 0.28 ? "heart" : Math.random() < 0.5 ? "circle" : "rect",
        life: 1,
        decay: 0.006 + Math.random() * 0.006,
      };
    });

    let rafId = 0;
    const start = performance.now();
    const duration = 5200;

    const drawHeart = (size) => {
      const s = size / 16;
      ctx.beginPath();
      ctx.moveTo(0, 5 * s);
      ctx.bezierCurveTo(-10 * s, -4 * s, -4 * s, -12 * s, 0, -5 * s);
      ctx.bezierCurveTo(4 * s, -12 * s, 10 * s, -4 * s, 0, 5 * s);
      ctx.fill();
    };

    const frame = (now) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      let alive = false;
      for (const p of particles) {
        p.vy += 0.22;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
        p.life -= p.decay;

        if (p.life <= 0 || p.y > height + 30) continue;
        alive = true;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "heart") {
          drawHeart(p.size * 1.5);
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }

      if (alive && elapsed < duration) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        cancelAnimationFrame(rafId);
      }
    };

    rafId = requestAnimationFrame(frame);
  }

  // ---------- Автомасштабирование письма на ПК ----------
  // На широком экране, если письмо не помещается по высоте,
  // плавно уменьшаем его, чтобы всё приглашение было видно без прокрутки.
  let fitRaf = 0;

  function fitLetterScale() {
    const letter = $("letter");
    if (!letter || letter.hidden) return;
    const card = letter.querySelector(".letter-card");
    if (!card) return;

    card.style.zoom = "";
    if (window.innerWidth < 700 || window.innerHeight < 500) return;

    const available = window.innerHeight - 96;
    const natural = card.offsetHeight;
    if (natural > available) {
      const scale = Math.max(0.55, Math.min(1, available / natural));
      card.style.zoom = scale.toFixed(4);
    }
  }

  function scheduleFit() {
    if (fitRaf) cancelAnimationFrame(fitRaf);
    fitRaf = requestAnimationFrame(() => {
      fitRaf = 0;
      fitLetterScale();
    });
  }

  // ---------- Переходы между экранами ----------
  function showScreen(section) {
    section.hidden = false;
    section.classList.remove("is-entering");
    // перезапуск анимации появления
    void section.offsetWidth;
    section.classList.add("is-entering");
    if (section.id === "letter") {
      scheduleFit();
      window.setTimeout(scheduleFit, 120);
      window.setTimeout(scheduleFit, 450);
    }
  }

  function openEnvelope() {
    const screen = $("envelope");
    const envelope = screen.querySelector(".envelope");
    if (!envelope || envelope.classList.contains("open")) return;

    // Запускаем фоновую мелодию внутри жеста пользователя (клик/Enter),
    // иначе браузер заблокирует звук.
    if (musicApi && musicApi.startOnOpen && !musicApi.isPlaying()) {
      try {
        musicApi.start();
      } catch {
        /* звук недоступен — сайт работает без музыки */
      }
    }

    envelope.classList.add("open");
    const letter = $("letter");

    window.setTimeout(() => {
      showScreen(letter);
      // Прокручиваем к началу письма
      window.scrollTo({ top: 0, behavior: "auto" });
    }, reducedMotion ? 0 : 620);

    window.setTimeout(() => {
      screen.classList.add("is-closing");
      window.setTimeout(() => {
        screen.hidden = true;
      }, reducedMotion ? 0 : 460);
    }, reducedMotion ? 0 : 950);
  }

  // ---------- Ответ «Да» ----------
  function acceptInvitation() {
    const { date, hour, place } = getSelected();
    const letter = $("letter");
    const response = $("response");
    const dateTimeLabel = date ? (hour ? `${date.label}, ${hour}` : date.label) : "";

    const chips = $("summary-chips");
    chips.innerHTML = "";

    if (date) {
      const chip = document.createElement("span");
      chip.className = "summary-chip";
      chip.textContent = "📅 " + dateTimeLabel;
      chips.appendChild(chip);
    }
    if (place) {
      const chip = document.createElement("span");
      chip.className = "summary-chip";
      chip.textContent = `${place.emoji || "❤"} ${place.label}`;
      chips.appendChild(chip);
    }

    // Ответ в Telegram
    const responseCfg = cfg.response || {};
    const tgBtn = $("telegram-btn");
    const username = (responseCfg.telegramUsername || "").replace(/^@/, "").trim();
    if (username) {
      const parts = ["Я согласна! ❤"];
      if (dateTimeLabel) parts.push(dateTimeLabel);
      if (place) parts.push(`${place.emoji || "❤"} ${place.label}`);
      const text = parts.join(" · ");

      let pageUrl = "";
      try {
        pageUrl = window.location.href.split("#")[0];
      } catch {
        pageUrl = "";
      }

      const shareUrl =
        "https://t.me/share/url?url=" + encodeURIComponent(pageUrl) + "&text=" + encodeURIComponent(text);
      tgBtn.href = shareUrl;
      tgBtn.textContent = responseCfg.telegramButton || "Отправить ответ в Telegram";
      tgBtn.hidden = false;
    } else {
      tgBtn.hidden = true;
    }

    letter.hidden = true;
    showScreen(response);
    window.scrollTo({ top: 0, behavior: "auto" });

    // Небольшая задержка, чтобы карточка успела появиться
    window.setTimeout(launchConfetti, reducedMotion ? 0 : 180);
  }

  // ---------- Музыка ----------
  // Вариант 1: внешний файл (cfg.music.src).
  // Вариант 2: встроенная мелодия «Let It Snow» на Web Audio API (cfg.music.melody).
  // Файл не нужен: мелодия синтезируется «музыкальной шкатулкой» прямо в браузере.

  const NOTE_INDEX = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

  function noteToFreq(name) {
    const m = /^([A-G]#?)(\d)$/.exec(name);
    if (!m) return 0;
    const midi = (Number(m[2]) + 1) * 12 + NOTE_INDEX[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // «Let It Snow»: [нота, длительность в восьмых], null — пауза.
  const LET_IT_SNOW = [
    ["C5", 1], ["C5", 0.5], ["C5", 0.5], ["C5", 1], ["A#5", 0.5], ["A5", 0.5], ["G5", 1], ["F5", 1], ["C5", 2],
    ["C5", 1], ["C5", 0.5], ["G5", 0.5], ["F5", 0.5], ["G5", 0.5], ["F5", 1], ["E5", 0.5], ["C5", 3.5],
    ["D5", 1], ["D5", 0.5], ["D5", 0.5], ["C5", 1], ["A#5", 0.5], ["A5", 0.5], ["G5", 3], [null, 1],
    ["E5", 1], ["D5", 1], ["C5", 1], ["C5", 0.5], ["A#5", 0.5], ["A5", 1], ["A5", 0.5], ["G5", 0.5], ["F5", 2],
    ["C5", 1], ["C5", 0.5], ["C5", 0.5], ["A#5", 0.5], ["A5", 0.5], ["G5", 1], ["F5", 1], ["C5", 2.5], [null, 0.5],
    ["C5", 1], ["C5", 0.5], ["G5", 0.5], ["F5", 0.5], ["G5", 0.5], ["C5", 0.5], ["F5", 0.5], ["E5", 0.5], ["C5", 3], [null, 0.5],
    ["D5", 1], ["D5", 0.5], ["D5", 0.5], ["C5", 1], ["A#5", 0.5], ["A5", 0.5], ["G5", 3], [null, 1],
    ["E5", 1], ["D5", 1], ["C5", 1], ["C5", 0.5], ["A#5", 0.5], ["A5", 1], ["A5", 0.5], ["G5", 0.5], ["F5", 2],
    [null, 2],
  ];

  let musicApi = null;

  function initMusic() {
    const music = cfg.music || {};
    const audio = $("bg-music");
    const btn = $("music-btn");
    const label = btn.querySelector(".music-label");
    const isFile = Boolean(music.src);
    const isMelody = !isFile && music.melody === "let-it-snow";
    if (!isFile && !isMelody) return;

    btn.hidden = false;
    let playing = false;
    const idleTitle = music.title || "Музыка";
    if (label) label.textContent = idleTitle;

    const setPlaying = (value) => {
      playing = value;
      btn.classList.toggle("is-playing", value);
      btn.setAttribute("aria-label", value ? "Выключить музыку" : "Включить музыку");
      if (label) label.textContent = value ? "Пауза" : idleTitle;
    };

    // ---- Внешний аудиофайл ----
    if (isFile) {
      audio.src = music.src;
      const startFile = async () => {
        try {
          await audio.play();
          setPlaying(true);
        } catch {
          setPlaying(false);
        }
      };
      const stopFile = () => {
        audio.pause();
        setPlaying(false);
      };
      btn.addEventListener("click", () => (playing ? stopFile() : startFile()));
      musicApi = { startOnOpen: Boolean(music.startOnOpen), start: startFile, isPlaying: () => playing };
      return;
    }

    // ---- Встроенная мелодия (Web Audio API) ----
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      btn.hidden = true;
      return;
    }

    const EIGHTH = 0.27; // длительность восьмой доли, сек (~111 bpm)
    let ctx = null;
    let master = null;
    let timer = 0;
    let noteIndex = 0;
    let nextNoteTime = 0;

    const scheduleNote = (freq, time, duration) => {
      // Основной тон «музыкальной шкатулки»
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.16, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.25, duration * 1.8));
      osc.connect(gain);
      gain.connect(master);
      osc.start(time);
      osc.stop(time + Math.max(0.3, duration * 1.9));

      // Тихий обертон-«колокольчик»
      const harm = ctx.createOscillator();
      harm.type = "triangle";
      harm.frequency.setValueAtTime(freq * 2, time);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, time);
      hg.gain.exponentialRampToValueAtTime(0.035, time + 0.01);
      hg.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.2, duration * 1.1));
      harm.connect(hg);
      hg.connect(master);
      harm.start(time);
      harm.stop(time + Math.max(0.25, duration * 1.2));
    };

    const pump = () => {
      if (!ctx) return;
      const now = ctx.currentTime;
      while (nextNoteTime < now + 0.35) {
        const [note, eighths] = LET_IT_SNOW[noteIndex];
        const duration = eighths * EIGHTH;
        if (note) scheduleNote(noteToFreq(note), nextNoteTime, duration);
        nextNoteTime += duration;
        noteIndex = (noteIndex + 1) % LET_IT_SNOW.length;
      }
    };

    const startMelody = () => {
      if (ctx) return;
      try {
        ctx = new AudioCtor();
      } catch {
        btn.hidden = true;
        return;
      }
      master = ctx.createGain();
      master.gain.value = 0.9;

      // Мягкое эхо для «шкатулочного» звучания
      const delay = ctx.createDelay(0.6);
      delay.delayTime.value = 0.29;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.22;
      const wet = ctx.createGain();
      wet.gain.value = 0.18;
      master.connect(ctx.destination);
      master.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(ctx.destination);

      noteIndex = 0;
      nextNoteTime = ctx.currentTime + 0.08;
      if (ctx.state === "suspended") {
        try {
          const resumed = ctx.resume();
          if (resumed && resumed.catch) resumed.catch(() => {});
        } catch {
          /* ignore */
        }
      }
      pump();
      timer = window.setInterval(pump, 100);
      setPlaying(true);
    };

    const stopMelody = () => {
      if (timer) {
        window.clearInterval(timer);
        timer = 0;
      }
      const old = ctx;
      ctx = null;
      master = null;
      if (old) {
        try {
          old.close();
        } catch {
          /* ignore */
        }
      }
      setPlaying(false);
    };

    btn.addEventListener("click", () => {
      if (playing) stopMelody();
      else startMelody();
    });

    // Если вкладку скрыли — ставим на паузу, чтобы не играло в фоне
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && playing) stopMelody();
    });

    musicApi = { startOnOpen: Boolean(music.startOnOpen), start: startMelody, isPlaying: () => playing };
  }

  // ---------- Инициализация ----------
  function init() {
    applyTheme(cfg.theme);
    paintTexts();
    renderPhoto(0, false);
    initPhotoGestures();
    renderOptions();
    initDeclineButton();
    initMusic();

    const envelopeScreen = $("envelope");
    envelopeScreen.addEventListener("click", openEnvelope);
    envelopeScreen.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openEnvelope();
      }
    });

    $("accept-btn").addEventListener("click", acceptInvitation);

    window.addEventListener("resize", scheduleFit);
    window.addEventListener("orientationchange", () => window.setTimeout(scheduleFit, 150));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
