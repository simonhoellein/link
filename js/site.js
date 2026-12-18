(() => {
  "use strict";

  const root = document.documentElement;
  const $ = (selector) => document.querySelector(selector);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const prefersDark = matchMedia("(prefers-color-scheme: dark)");
  const loadedAt = Date.now();

  const LINKS = {
    github: "https://github.com/simonhoellein",
    instagram: "https://www.instagram.com/simonhoellein_",
    linkedin: "https://www.linkedin.com/in/simon-hoellein",
    spotify: "https://open.spotify.com/user/simonhoellein",
    strava: "https://www.strava.com/athletes/simonhoellein",
    inlay: "https://github.com/simonhoellein/inlay",
    plated: "https://github.com/simonhoellein/plated",
    docker: "https://hub.docker.com/u/simonhoellein",
    grok: "https://grok-debugger.shoellein.de",
    time: "https://time.shoellein.de",
    wakatime: "https://wakatime.com/@shoellein",
    status: "https://status.shoellein.de",
    mail: "mailto:contact@shoellein.de",
    homepage: "https://www.shoellein.de",
  };

  /* Toasts and effects
  ---------------------------------------------------------------- */
  const toasts = $("#toasts");

  function toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    toasts.append(el);
    setTimeout(() => {
      el.classList.add("is-leaving");
      el.addEventListener("animationend", () => el.remove(), { once: true });
    }, 3200);
  }

  function confetti(emojis, count = 36) {
    if (reducedMotion.matches) return;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti";
      piece.setAttribute("aria-hidden", "true");
      piece.textContent = emojis[i % emojis.length];
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.fontSize = `${1 + Math.random() * 1.4}rem`;
      piece.style.animationDelay = `${Math.random() * 0.8}s`;
      piece.style.setProperty("--fall", `${2.4 + Math.random() * 2}s`);
      piece.style.setProperty("--drift", `${(Math.random() - 0.5) * 30}vw`);
      piece.style.setProperty("--spin", `${(Math.random() - 0.5) * 720}deg`);
      piece.addEventListener("animationend", () => piece.remove(), { once: true });
      document.body.append(piece);
    }
  }

  function floatEmoji(emoji, x, y) {
    if (reducedMotion.matches) return;
    const el = document.createElement("span");
    el.className = "float-emoji";
    el.setAttribute("aria-hidden", "true");
    el.textContent = emoji;
    el.style.left = `${x - 14}px`;
    el.style.top = `${y - 20}px`;
    el.style.setProperty("--drift", `${(Math.random() - 0.5) * 60}px`);
    el.addEventListener("animationend", () => el.remove(), { once: true });
    document.body.append(el);
  }

  function playOnce(element, className, duration) {
    if (reducedMotion.matches) return;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    setTimeout(() => element.classList.remove(className), duration);
  }

  const barrelRoll = () => playOnce(root, "is-rolling", 1000);
  const shake = () => playOnce(root, "is-shaking", 500);

  function toggleParty() {
    const on = root.classList.toggle("is-party");
    if (on) confetti(["🎉", "💿", "🐳", "📼", "✨"], 48);
    toast(on ? "party mode on. +30 lives" : "party mode off. back to work");
    return on;
  }

  /* Theme
  ---------------------------------------------------------------- */
  const themeButton = $("#theme-toggle");
  const effectiveTheme = () => root.dataset.theme || (prefersDark.matches ? "dark" : "light");

  function setTheme(theme) {
    if (theme === "auto") {
      delete root.dataset.theme;
      try { localStorage.removeItem("theme"); } catch {}
    } else {
      root.dataset.theme = theme;
      try { localStorage.setItem("theme", theme); } catch {}
    }
    syncThemeButton();
  }

  function syncThemeButton() {
    const light = effectiveTheme() === "light";
    themeButton.classList.toggle("is-light", light);
    themeButton.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  }

  let themeClicks = [];
  themeButton.addEventListener("click", () => {
    setTheme(effectiveTheme() === "dark" ? "light" : "dark");
    const now = Date.now();
    themeClicks = themeClicks.filter((t) => now - t < 3000).concat(now);
    if (themeClicks.length >= 8) {
      themeClicks = [];
      toast("easy there, the photons need a break");
      confetti(["🌞", "🌚"], 24);
    }
  });
  prefersDark.addEventListener("change", syncThemeButton);
  syncThemeButton();

  /* Typed tagline
  ---------------------------------------------------------------- */
  const typed = $("#typed");
  const roles = [
    "DevOps engineer @ Intershop",
    "enthusiastic self-hoster",
    "based in Regensburg",
    "probably fixing a pipeline",
  ];

  async function typeLoop() {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    let index = 0;
    for (;;) {
      await wait(2200);
      const current = roles[index];
      for (let i = current.length; i >= 0; i--) {
        typed.textContent = current.slice(0, i);
        await wait(28);
      }
      index = (index + 1) % roles.length;
      const next = roles[index];
      for (let i = 1; i <= next.length; i++) {
        typed.textContent = next.slice(0, i);
        await wait(55 + Math.random() * 45);
      }
    }
  }

  if (!reducedMotion.matches) typeLoop();

  /* Live status (served by worker/index.js)
  ---------------------------------------------------------------- */
  let statusCache = null;

  async function fetchStatus() {
    if (statusCache) return statusCache;
    const response = await fetch("/api/status", { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const data = await response.json();
    if (!Number.isInteger(data.total) || data.total === 0) throw new Error("no monitors");
    statusCache = data;
    return data;
  }

  function describeStatus({ up, down, maintenance, total }) {
    if (down > 0) return { state: "is-down", text: `${down} of ${total} systems down` };
    if (maintenance > 0) return { state: "is-maintenance", text: `${up}/${total} up, ${maintenance} in maintenance` };
    return { state: "is-ok", text: `all ${total} systems up` };
  }

  // The pill is visible from the start and only changes its text, so loading the status does not shift the layout
  const statusPill = $("#status-pill");
  fetchStatus().then((data) => {
    const { state, text } = describeStatus(data);
    statusPill.classList.replace("is-pending", state);
    $("#status-text").textContent = text;
    const meta = $("#status-meta");
    meta.classList.add(state);
    meta.textContent = `${data.up}/${data.total} up`;
    meta.hidden = false;
  }).catch(() => {
    // Without the worker (local preview, Docker) the pill stays a plain link to the status page
    $("#status-text").textContent = "status page";
  });

  /* Latest releases of the featured apps from GitHub
  ---------------------------------------------------------------- */
  // Unauthenticated GitHub API calls are limited to 60 per hour per IP, so each result is cached for an hour
  const RELEASE_TTL = 60 * 60 * 1000;
  const NEW_FOR = 30 * 24 * 60 * 60 * 1000;

  async function fetchRelease(repo) {
    const storageItem = `${repo}-release`;
    try {
      const cached = JSON.parse(localStorage.getItem(storageItem));
      if (cached && Date.now() - cached.fetchedAt < RELEASE_TTL) return cached;
    } catch {}
    const url = `https://api.github.com/repos/simonhoellein/${repo}/releases/latest`;
    const response = await fetch(url, { headers: { accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`github ${response.status}`);
    const { tag_name: tag, published_at: publishedAt } = await response.json();
    if (typeof tag !== "string" || !tag) throw new Error("no tag");
    const release = { tag, publishedAt, fetchedAt: Date.now() };
    try { localStorage.setItem(storageItem, JSON.stringify(release)); } catch {}
    return release;
  }

  // Expects the badges #<repo>-version and #<repo>-new on the page
  function showRelease(repo) {
    fetchRelease(repo).then((release) => {
      const version = $(`#${repo}-version`);
      version.textContent = release.tag;
      version.hidden = false;
      const published = Date.parse(release.publishedAt);
      $(`#${repo}-new`).hidden = !(Date.now() - published < NEW_FOR);
    }).catch(() => {
      // Offline, rate limited or not released yet: the card simply shows no version
    });
  }

  ["inlay", "plated"].forEach(showRelease);

  /* Live clock on the Time card
  ---------------------------------------------------------------- */
  const clock = $("#live-clock");
  const formatTime = (date) => date.toLocaleTimeString("en-GB", { hour12: false });

  function tick() {
    const now = new Date();
    const leet = now.getHours() === 13 && now.getMinutes() === 37;
    clock.textContent = leet ? "13:37 leet o'clock" : formatTime(now);
    clock.classList.toggle("is-leet", leet);
  }

  tick();
  setInterval(tick, 1000);

  /* Cursor spotlight on cards
  ---------------------------------------------------------------- */
  document.querySelectorAll(".card, .feature").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });

  /* Avatar
  ---------------------------------------------------------------- */
  const avatar = $("#avatar");
  const waves = ["👋", "🙌", "😄", "✌️", "🤘"];
  let avatarClicks = 0;
  let avatarTimer;

  avatar.addEventListener("click", (event) => {
    const rect = avatar.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top;
    floatEmoji(waves[avatarClicks % waves.length], x, y);
    avatarClicks++;
    clearTimeout(avatarTimer);
    avatarTimer = setTimeout(() => { avatarClicks = 0; }, 1500);
    if (avatarClicks === 1) toast("hi there!");
    if (avatarClicks === 7) {
      avatarClicks = 0;
      playOnce(avatar, "is-rolling", 900);
      toast("achievement unlocked: professional clicker 🏆");
    }
  });

  /* Tab title
  ---------------------------------------------------------------- */
  const title = document.title;
  document.addEventListener("visibilitychange", () => {
    document.title = document.hidden ? "👀 come back, I have links" : title;
  });

  /* Shell
  ---------------------------------------------------------------- */
  const shell = $("#shell");
  const out = $("#shell-out");
  const input = $("#shell-in");
  const history = [];
  let historyIndex = 0;
  let greeted = false;

  function print(...parts) {
    const line = document.createElement("p");
    for (const part of parts) {
      if (Array.isArray(part)) {
        const span = document.createElement("span");
        span.className = part[1];
        span.textContent = part[0];
        line.append(span);
      } else {
        line.append(part);
      }
    }
    out.append(line);
    out.scrollTop = out.scrollHeight;
  }

  function openLink(name) {
    const url = LINKS[name];
    if (!url) return false;
    if (url.startsWith("mailto:")) location.href = url;
    else window.open(url, "_blank", "noopener");
    return true;
  }

  const formatDuration = (ms) => {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    return m > 0 ? `${m} min, ${s % 60} s` : `${s} s`;
  };

  const COMMANDS = {
    help() {
      print(["available commands", "t-accent"]);
      const rows = [
        ["whoami", "who is this guy"],
        ["ls", "list links"],
        ["open <name>", "open a link, e.g. open inlay"],
        ["cat about.txt", "a few words about me"],
        ["neofetch", "system info, obviously"],
        ["uptime", "live status of my servers"],
        ["theme <dark|light|auto>", "change the theme"],
        ["date, echo, history", "the classics"],
        ["clear, exit", "clean up or leave"],
      ];
      for (const [cmd, text] of rows) print(["  " + cmd.padEnd(26), "t-ok"], text);
      print(["  …and a few that are not on this list.", "t-dim"]);
    },
    whoami() {
      print("simon: DevOps engineer @ Intershop, self-hoster, Regensburg, DE.");
    },
    ls() {
      const names = Object.keys(LINKS);
      print(...names.flatMap((name) => [[name, name === "inlay" || name === "plated" ? "t-accent" : "t-cyan"], "  "]));
    },
    open(args) {
      if (!args[0]) return print(["usage: open <name>. try ", "t-dim"], ["ls", "t-ok"]);
      if (openLink(args[0])) print(["opening ", "t-dim"], [args[0], "t-cyan"], ["…", "t-dim"]);
      else print(["open: no such link: " + args[0], "t-err"]);
    },
    cd(args) {
      if (!args[0] || args[0] === "~") return print(["you are already home.", "t-dim"]);
      COMMANDS.open(args);
    },
    cat(args) {
      if (args[0] === "about.txt") {
        print("Hi, I'm Simon. I work at Intershop and self-host more");
        print("services than is probably healthy. I like to explore");
        print("and build stuff that is useful (or not).");
      } else if (!args[0]) {
        print(["cat: waiting for input that will never come. try ", "t-dim"], ["cat about.txt", "t-ok"]);
      } else {
        print(["cat: " + args[0] + ": no such file. there's only about.txt", "t-err"]);
      }
    },
    neofetch() {
      const theme = effectiveTheme();
      const blank = " ".repeat(11);
      // Logo and info side by side; the logo is skipped when the shell is too narrow
      const art = out.clientWidth >= 440
        ? [" ___  _  _ ", "/ __|| || |", "\\__ \\| __ |", "|___/|_||_|", blank, blank, blank]
        : [];
      const info = [
        [["simon", "t-accent"], ["@", "t-dim"], ["link", "t-accent"]],
        [["os      ", "t-ok"], "modified littlelink"],
        [["host    ", "t-ok"], "✨ somewhere "],
        [["shell   ", "t-ok"], "simsh 1.0"],
        [["uptime  ", "t-ok"], formatDuration(Date.now() - loadedAt)],
        [["theme   ", "t-ok"], theme],
        [["links   ", "t-ok"], String(Object.keys(LINKS).length)],
      ];
      info.forEach((row, i) => print(...(art.length ? [[art[i], i < 2 ? "t-accent" : "t-violet"], "   "] : []), ...row));
    },
    async uptime() {
      print(["up " + formatDuration(Date.now() - loadedAt) + " (this tab)", "t-dim"]);
      try {
        const data = await fetchStatus();
        const { state, text } = describeStatus(data);
        print([text, state === "is-ok" ? "t-ok" : state === "is-down" ? "t-err" : "t-accent"]);
      } catch {
        print(["status api unreachable. the status page knows more: ", "t-dim"], ["open status", "t-ok"]);
      }
    },
    docker(args) {
      if (args[0] === "ps") {
        print(["CONTAINER ID   IMAGE                  STATUS        NAMES", "t-dim"]);
        print("1337c10c4444   nothing-to-see-here    Up forever    hi-there");
      } else if (args[0] === "run") {
        print(["Hello from Docker!", "t-cyan"]);
        print("This message shows that your installation appears to be working correctly.");
        confetti(["🐳", "📦"], 20);
      } else {
        print(["usage: docker ps | docker run hello-world", "t-dim"]);
      }
    },
    theme(args) {
      const next = args[0];
      if (!["dark", "light", "auto"].includes(next)) return print(["usage: theme <dark|light|auto>", "t-dim"]);
      setTheme(next);
      print(["theme set to " + next, "t-ok"]);
    },
    date() { print(new Date().toString()); },
    echo(args) { print(args.join(" ")); },
    history() { history.forEach((cmd, i) => print([String(i + 1).padStart(4) + "  ", "t-dim"], cmd)); },
    clear() { out.replaceChildren(); },
    exit() { shell.close(); },
    quit() { shell.close(); },
    // Unlisted
    sudo(args) {
      if (args.join(" ") === "make me a sandwich") return print("okay.");
      print(["simon is not in the sudoers file. this incident will be not reported.", "t-err"]);
    },
    rm(args) {
      if (args.some((a) => a.startsWith("-") && a.includes("r"))) {
        print(["rm: permission denied. also, rude.", "t-err"]);
        shake();
      } else {
        print(["rm: nothing here is yours to delete", "t-dim"]);
      }
    },
    coffee() {
      ["    ( (", "     ) )", "  ........", "  |      |]", "  \\      /", "   `----'"].forEach((row) => print([row, "t-art t-accent"]));
      print(["error 418: I'm a teapot", "t-err"]);
    },
    vim() { print("you are now stuck in vim. just kidding, type exit."); },
    emacs() { print("nice operating system, it just needs a good editor."); },
    nano () { print("just use vim, please..."); },
    ping() {
      const start = performance.now();
      fetch(location.pathname, { method: "HEAD", cache: "no-store" })
        .then(() => print(`64 bytes from ${location.host || "localhost"}: time=${Math.round(performance.now() - start)} ms`))
        .catch(() => print(["ping: you seem to be offline", "t-err"]));
    },
    hello() { print("👋 hi! nice to see you in here."); },
    party() { toggleParty(); },
    konami() { print(["↑ ↑ ↓ ↓ ← → ← → b a", "t-violet"], ["  (outside the shell)", "t-dim"]); },
    barrelroll() { barrelRoll(); },
    42() { print("the answer. now, what was the question?"); },
  };
  COMMANDS.brew = COMMANDS.coffee;
  COMMANDS.hi = COMMANDS.hello;
  COMMANDS.nvim = COMMANDS.vim;

  async function run(raw) {
    const line = raw.trim();
    print(["simon@link:~$ ", "t-prompt"], line);
    if (!line) return;
    history.push(line);
    historyIndex = history.length;
    const [name, ...args] = line.split(/\s+/);
    const command = COMMANDS[name.toLowerCase()];
    if (command) await command(args);
    else print(["simsh: command not found: " + name + ". try ", "t-err"], ["help", "t-ok"]);
  }

  function complete() {
    const value = input.value;
    const parts = value.split(/\s+/);
    const pool = parts.length > 1 && ["open", "cd"].includes(parts[0]) ? Object.keys(LINKS) : Object.keys(COMMANDS).filter((c) => !/^\d/.test(c));
    const word = parts[parts.length - 1];
    const matches = pool.filter((option) => option.startsWith(word));
    if (matches.length === 1) {
      parts[parts.length - 1] = matches[0];
      input.value = parts.join(" ") + " ";
    } else if (matches.length > 1) {
      print(["simon@link:~$ ", "t-prompt"], value);
      print(["" + matches.join("  "), "t-dim"]);
    }
  }

  function openShell() {
    if (shell.open) return;
    shell.showModal();
    if (!greeted) {
      greeted = true;
      print(["welcome to simsh 1.0 on link.shoellein.de", "t-accent"]);
      print(["type ", "t-dim"], ["help", "t-ok"], [" to see what you can do. esc closes.", "t-dim"]);
    }
    input.focus();
  }

  $("#shell-open").addEventListener("click", openShell);

  $("#shell-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const value = input.value;
    input.value = "";
    run(value);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      complete();
    } else if (event.key === "ArrowUp" && historyIndex > 0) {
      event.preventDefault();
      input.value = history[--historyIndex];
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      historyIndex = Math.min(historyIndex + 1, history.length);
      input.value = history[historyIndex] ?? "";
    } else if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      COMMANDS.clear();
    }
  });

  // Clicking the empty terminal area focuses the prompt, like a real terminal
  shell.addEventListener("click", (event) => {
    if (event.target === shell) shell.close();
    else if (!window.getSelection()?.toString()) input.focus();
  });

  /* Global shortcuts: shell, Konami code, typed words
  ---------------------------------------------------------------- */
  const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  const WORDS = {
    sudo: () => toast("nice try. this incident will be reported."),
    roll: barrelRoll,
    coffee: () => { toast("☕ brewing… error 418: I'm a teapot"); confetti(["☕"], 16); },
    docker: () => { toast("🐳 docker compose up -d"); confetti(["🐳", "📦"], 24); },
    inlay: () => { toast("💿 now printing your J-card…"); confetti(["💿", "📼"], 24); },
    plated: () => { toast("🍽️ plating your recipe card…"); confetti(["🥄", "🍰", "🥗"], 24); },
    party: toggleParty,
  };
  let konamiProgress = [];
  let typedBuffer = "";

  document.addEventListener("keydown", (event) => {
    if (shell.open || event.target.closest("input, textarea, [contenteditable]")) return;

    if ((event.key === "/" && !event.ctrlKey && !event.metaKey) || (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      openShell();
      return;
    }

    const pressed = event.key.toLowerCase();
    konamiProgress = konamiProgress.concat(pressed).slice(-KONAMI.length);
    if (konamiProgress.join() === KONAMI.join()) {
      konamiProgress = [];
      toggleParty();
      return;
    }

    if (pressed.length === 1 && /[a-z]/.test(pressed) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typedBuffer = (typedBuffer + pressed).slice(-12);
      for (const [word, action] of Object.entries(WORDS)) {
        if (typedBuffer.endsWith(word)) {
          typedBuffer = "";
          action();
          break;
        }
      }
    }
  });

  /* Hello, fellow developer
  ---------------------------------------------------------------- */
  console.log(
    "%c simon@link %c\n\nHey, you opened the console. Respect.\nPress / on the page for a shell, or try the Konami code.\nSource: https://github.com/simonhoellein/link",
    "background:#ffb938;color:#1a1206;font:700 14px/2 monospace;padding:0 6px;border-radius:4px",
    "font:12px/1.5 monospace",
  );
})();
