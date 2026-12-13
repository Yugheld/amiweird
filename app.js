(() => {
  "use strict";

  const CFG = window.AMIWEIRD_CONFIG || {};
  const SB_URL = (CFG.SUPABASE_URL || "").replace(/\/+$/, "");
  const SB_KEY = CFG.SUPABASE_ANON_KEY || "";
  const DEMO = !SB_URL || !SB_KEY;

  const SEEN_KEY = "amiweird.seen";      // question ids answered this session (persisted)
  const STATS_KEY = "amiweird.stats";    // { answered, normal }
  const DEMO_KEY = "amiweird.demoCounts";

  // Used only in demo mode (no Supabase configured). Mirrors supabase/setup.sql.
  const DEMO_SEED = [
    ["Does someone's body count decide whether you'd date them?", 55, 45],
    ["Do you pee in the shower?", 70, 30],
    ["Do you sleep with socks on?", 20, 80],
    ["Do you eat the pizza crust?", 60, 40],
    ["Do you chew ice?", 35, 65],
    ["Do you eat food that fell on the floor?", 65, 35],
    ["Do you poop in public bathrooms?", 50, 50],
    ["Do you read the terms and conditions?", 5, 95],
    ["Do you pour milk before cereal?", 20, 80],
    ["Do you pick your nose?", 85, 15],
    ["Do you mumble aloud songs you don't know?", 75, 25],
    ["Do you pee sitting down?", 40, 60],
    ["Have you ever had dark thoughts that made you worry?", 85, 15],
    ["Have you ever looked through your partner's phone?", 60, 40],
    ["Do you compare yourself to people doing better than you?", 85, 15],
    ["Have you ever faked an orgasm?", 55, 45],
    ["Do you have a favorite parent?", 50, 50],
    ["Do you lie about how much you make?", 45, 55],
    ["Do you lie on your resume?", 60, 40],
    ["Do you feel bitter when you see friends succeed?", 40, 60],
    ["Do you feel like you're falling behind in life?", 70, 30],
    ["Do you masturbate daily?", 35, 65],
    ["Have you stayed with someone just to not be alone?", 55, 45],
    ["Do you check your ex's social media?", 70, 30],
    ["Have you felt nothing at a funeral?", 30, 70],
    ["Do you secretly think you're smarter than most people?", 70, 30],
    ["Do you pretend to be happy for others when you're not?", 65, 35],
    ["Do you delete messages so your partner won't see them?", 35, 65],
    ["Have you ever cheated on a partner?", 25, 75],
    ["Have you thought about cheating on a partner?", 45, 55],
    ["Do you feel like you're faking your personality?", 40, 60],
    ["Have you ever cried after sex?", 30, 70],
    ["Do you judge people by their looks?", 70, 30],
  ];

  const NORMAL_LINES = ["You're normal!", "Totally normal.", "You're one of us.", "Certified normal."];
  const NORMAL_EMOJI = ["😌", "🙂", "🤝", "✅"];
  const WEIRD_LINES = ["You're a weird mfer", "Weird mfer alert", "You're a weird mfer 👀"];
  const WEIRD_EMOJI = ["🤨", "👽", "🦄", "🫠"];

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const load = (k, fallback) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fallback; } catch { return fallback; }
  };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  function percents(yes, no) {
    const total = yes + no;
    if (!total) return { yes: 50, no: 50, total: 0 };
    const y = Math.round((yes / total) * 100);
    return { yes: y, no: 100 - y, total };
  }

  // Turn "Do you pee in the shower?" into "pee in the shower" (+ do/don't) for share text.
  const PRONOUNS = [
    [/\byou're\b/gi, "they're"], [/\byou'd\b/gi, "they'd"], [/\byou've\b/gi, "they've"],
    [/\byourself\b/gi, "themselves"], [/\byours\b/gi, "theirs"], [/\byour\b/gi, "their"],
    [/\b(made|make|makes|let|than|to|for|with|at|about|like)\s+you\b/gi, "$1 them"],
    [/\byou$/i, "them"],
    [/\byou\b/gi, "they"],
  ];
  const toThirdPerson = (s) => PRONOUNS.reduce((acc, [re, rep]) => acc.replace(re, rep), s);

  function shareStatement(question, saidYes) {
    const q = question.trim().replace(/\?+$/, "");
    let m;
    if ((m = q.match(/^do you (.+)$/i))) {
      return `${saidYes ? "" : "don't "}${toThirdPerson(m[1])}`;
    }
    if ((m = q.match(/^have you ever (.+)$/i))) {
      return `${saidYes ? "have" : "have never"} ${toThirdPerson(m[1])}`;
    }
    if ((m = q.match(/^have you (.+)$/i))) {
      return `${saidYes ? "have" : "haven't"} ${toThirdPerson(m[1])}`;
    }
    return null; // can't rephrase nicely; caller falls back
  }

  function buildShareText(question, saidYes, pct) {
    let stmt = shareStatement(question, saidYes);
    // avoid double negatives like "haven't felt nothing"
    if (stmt && !saidYes && /\b(nothing|never|nobody|no one)\b/i.test(stmt.replace(/^(don't|haven't|have never)\s/, ""))) stmt = null;
    const n = saidYes ? pct.yes : pct.no;
    const link = location.origin + location.pathname;
    const line = stmt
      ? `${n}% of people ${stmt}.`
      : `${n}% of people said ${saidYes ? "Yes" : "No"} to "${question}"`;
    return { text: `${line} Am I weird? Find out:`, url: link };
  }

  // ---------- data ----------
  async function sb(path, opts = {}) {
    const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
      ...opts,
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        "Content-Type": "application/json",
        ...(opts.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    return res.json();
  }

  async function fetchQuestions() {
    if (DEMO) {
      const counts = load(DEMO_KEY, {});
      return DEMO_SEED.map(([text, y, n], i) => {
        const id = `demo-${i}`;
        const c = counts[id] || [0, 0];
        return { id, question_text: text, yes_count: y + c[0], no_count: n + c[1] };
      });
    }
    return sb("questions?select=id,question_text,yes_count,no_count");
  }

  async function sendVote(id, saidYes) {
    if (DEMO) {
      const counts = load(DEMO_KEY, {});
      const c = counts[id] || [0, 0];
      c[saidYes ? 0 : 1]++;
      counts[id] = c;
      save(DEMO_KEY, counts);
      return null;
    }
    const rows = await sb("rpc/vote", {
      method: "POST",
      body: JSON.stringify({ q_id: id, answer: saidYes }),
    });
    return Array.isArray(rows) ? rows[0] : rows;
  }

  // ---------- state ----------
  let questions = [];
  let current = null;
  let lastAnswer = null; // { saidYes, pct }
  let seen = new Set(load(SEEN_KEY, []));
  let stats = load(STATS_KEY, { answered: 0, normal: 0 });

  // ---------- views ----------
  const VIEWS = ["loading", "question-view", "result-view", "done-view", "error-view"];
  let activeView = "loading";

  function show(id) {
    const prev = $(activeView);
    const next = $(id);
    if (prev === next) return;
    const swap = () => {
      VIEWS.forEach((v) => { $(v).hidden = v !== id; $(v).classList.remove("leaving"); });
      activeView = id;
    };
    if (prev && !prev.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      prev.classList.add("leaving");
      setTimeout(swap, 180);
    } else {
      swap();
    }
  }

  function setMood(mood) {
    document.body.classList.toggle("is-normal", mood === "normal");
    document.body.classList.toggle("is-weird", mood === "weird");
  }

  function updateStreak() {
    const el = $("streak");
    if (!stats.answered) { el.hidden = true; return; }
    const weirdPct = Math.round(((stats.answered - stats.normal) / stats.answered) * 100);
    el.textContent = `${stats.answered} answered · ${weirdPct}% weird`;
    el.hidden = false;
  }

  function nextQuestion() {
    setMood(null);
    const remaining = questions.filter((q) => !seen.has(q.id));
    if (!remaining.length) {
      const s = scoreSummary();
      setMood(s.isWeird ? "weird" : "normal");
      $("done-emoji").textContent = s.emoji;
      $("done-verdict").textContent = `You're ${s.weirdPct}% weird`;
      $("done-summary").innerHTML =
        `You were in the minority on <strong>${s.weird} of ${s.answered}</strong> questions. ` +
        (s.isWeird ? "Honestly? Weird mfer energy." : "Pretty normal, all things considered.");
      show("done-view");
      return;
    }
    current = pick(remaining);
    $("question-text").textContent = current.question_text;
    $("btn-yes").disabled = false;
    $("btn-no").disabled = false;
    show("question-view");
  }

  function renderResult(q, saidYes, yes, no) {
    const pct = percents(yes, no);
    const mine = saidYes ? pct.yes : pct.no;
    const isNormal = mine >= 50;
    const emoji = isNormal ? pick(NORMAL_EMOJI) : pick(WEIRD_EMOJI);
    lastAnswer = { saidYes, pct, isNormal, emoji };

    $("result-question").textContent = q.question_text;
    $("verdict-emoji").textContent = emoji;
    $("verdict").textContent = isNormal ? pick(NORMAL_LINES) : pick(WEIRD_LINES);
    $("match").innerHTML =
      `<strong>${mine}%</strong> of people also said <strong>${saidYes ? "Yes" : "No"}</strong>`;
    $("row-yes").classList.toggle("mine", saidYes);
    $("row-no").classList.toggle("mine", !saidYes);

    $("pct-yes").textContent = `${pct.yes}%`;
    $("pct-no").textContent = `${pct.no}%`;
    // start bars at 0 then animate to value
    $("fill-yes").style.width = "0";
    $("fill-no").style.width = "0";
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $("fill-yes").style.width = `${pct.yes}%`;
      $("fill-no").style.width = `${pct.no}%`;
    }));
    return isNormal;
  }

  function answer(saidYes) {
    if (!current) return;
    const q = current;
    $("btn-yes").disabled = true;
    $("btn-no").disabled = true;

    // Show results instantly using known counts + this vote; correct with server numbers after.
    const yes = q.yes_count + (saidYes ? 1 : 0);
    const no = q.no_count + (saidYes ? 0 : 1);
    q.yes_count = yes;
    q.no_count = no;

    const isNormal = renderResult(q, saidYes, yes, no);
    setMood(isNormal ? "normal" : "weird");
    show("result-view");

    seen.add(q.id);
    save(SEEN_KEY, [...seen]);
    stats.answered++;
    if (isNormal) stats.normal++;
    save(STATS_KEY, stats);
    updateStreak();
    if (navigator.vibrate) navigator.vibrate(isNormal ? 15 : [20, 40, 20]);

    sendVote(q.id, saidYes)
      .then((fresh) => {
        if (!fresh || current !== q) return;
        q.yes_count = fresh.yes_count;
        q.no_count = fresh.no_count;
        const pct = percents(fresh.yes_count, fresh.no_count);
        lastAnswer = { ...lastAnswer, pct };
        $("pct-yes").textContent = `${pct.yes}%`;
        $("pct-no").textContent = `${pct.no}%`;
        $("fill-yes").style.width = `${pct.yes}%`;
        $("fill-no").style.width = `${pct.no}%`;
        $("match").innerHTML =
          `<strong>${saidYes ? pct.yes : pct.no}%</strong> of people also said <strong>${saidYes ? "Yes" : "No"}</strong>`;
      })
      .catch(() => toast("Couldn't save your vote — check your connection"));
  }

  let toastTimer;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  // ---------- share image ----------
  const FONT = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
  const EMOJI_FONT = `"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines.length = maxLines;
      let last = lines[maxLines - 1];
      while (ctx.measureText(`${last}…`).width > maxWidth && last.includes(" ")) last = last.replace(/\s+\S*$/, "");
      lines[maxLines - 1] = `${last}…`;
    }
    return lines;
  }

  // Draws text centred, shrinking the font until it fits in maxLines. Returns the y below it.
  function fitText(ctx, text, { y, size, minSize, weight, color, maxWidth, maxLines, lineHeight }) {
    let s = size, lines;
    do {
      ctx.font = `${weight} ${s}px ${FONT}`;
      lines = wrapLines(ctx, text, maxWidth, 99);
      if (lines.length <= maxLines) break;
      s -= 4;
    } while (s > minSize);
    if (lines.length > maxLines) lines = wrapLines(ctx, text, maxWidth, maxLines);
    ctx.fillStyle = color;
    const lh = s * lineHeight;
    lines.forEach((l, i) => ctx.fillText(l, 540, y + s + i * lh));
    return y + s + (lines.length - 1) * lh;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawShareImage(question, { saidYes, pct, isNormal, emoji }) {
    const W = 1080, H = 1350, PAD = 90;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    const mood = isNormal ? "#22c55e" : "#a855f7";
    const moodRGB = isNormal ? "34,197,94" : "168,85,247";

    // background + glow
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 1000);
    g.addColorStop(0, `rgba(${moodRGB},.38)`);
    g.addColorStop(1, `rgba(${moodRGB},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    // logo
    ctx.font = `800 46px ${FONT}`;
    const logo = "Am I Weird", lw = ctx.measureText(logo).width, qw = ctx.measureText("?").width;
    const lx = W / 2 - (lw + qw) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#f5f5f5"; ctx.fillText(logo, lx, 130);
    ctx.fillStyle = "#a855f7"; ctx.fillText("?", lx + lw, 130);
    ctx.textAlign = "center";

    // question
    let y = fitText(ctx, `“${question}”`, {
      y: 180, size: 54, minSize: 40, weight: 700, color: "#cfcfcf",
      maxWidth: W - PAD * 2, maxLines: 3, lineHeight: 1.25,
    });

    // my answer pill
    y += 50;
    const pill = `I said ${saidYes ? "YES" : "NO"}`;
    ctx.font = `800 40px ${FONT}`;
    const pw = ctx.measureText(pill).width + 64;
    roundRect(ctx, W / 2 - pw / 2, y, pw, 76, 38);
    ctx.fillStyle = saidYes ? "#22c55e" : "#f43f5e";
    ctx.fill();
    ctx.fillStyle = saidYes ? "#04130a" : "#1a0308";
    ctx.fillText(pill, W / 2, y + 52);
    y += 76;

    // emoji
    ctx.font = `150px ${EMOJI_FONT}`;
    ctx.fillText(emoji, W / 2, y + 190);
    y += 210;

    // verdict
    y = fitText(ctx, isNormal ? "I'm normal!" : "I'm a weird mfer", {
      y: y, size: 116, minSize: 64, weight: 900, color: mood,
      maxWidth: W - PAD * 2, maxLines: 1, lineHeight: 1.05,
    });

    // stat line
    const mine = saidYes ? pct.yes : pct.no;
    const stat = isNormal ? `${mine}% of people agree with me` : `Only ${mine}% of people agree with me`;
    ctx.font = `600 44px ${FONT}`;
    ctx.fillStyle = "#e5e5e5";
    ctx.fillText(stat, W / 2, y + 80);

    // bars panel (anchored to bottom)
    const panelY = H - 380, panelH = 210;
    roundRect(ctx, PAD, panelY, W - PAD * 2, panelH, 32);
    ctx.fillStyle = "#151515"; ctx.fill();
    ctx.strokeStyle = "#2a2a2a"; ctx.lineWidth = 2; ctx.stroke();
    const rows = [["Yes", pct.yes, "#22c55e", saidYes], ["No", pct.no, "#f43f5e", !saidYes]];
    rows.forEach(([label, p, col, mineRow], i) => {
      const ry = panelY + 70 + i * 82;
      ctx.textAlign = "left";
      ctx.font = `800 40px ${FONT}`;
      ctx.fillStyle = mineRow ? "#f5f5f5" : "#8a8a8a";
      ctx.fillText(mineRow ? `${label} ✓` : label, PAD + 36, ry + 14);
      const bx = PAD + 170, bw = W - PAD * 2 - 170 - 150;
      roundRect(ctx, bx, ry - 14, bw, 30, 15); ctx.fillStyle = "#262626"; ctx.fill();
      if (p > 0) { roundRect(ctx, bx, ry - 14, Math.max(30, (bw * p) / 100), 30, 15); ctx.fillStyle = col; ctx.fill(); }
      ctx.textAlign = "right";
      ctx.fillStyle = "#f5f5f5";
      ctx.fillText(`${p}%`, W - PAD - 36, ry + 14);
    });
    ctx.textAlign = "center";

    // footer
    ctx.font = `700 40px ${FONT}`;
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("Are you weird? Find out ↓", W / 2, H - 100);
    ctx.font = `600 36px ${FONT}`;
    ctx.fillStyle = mood;
    ctx.fillText(location.host || "Am I Weird?", W / 2, H - 50);

    return c;
  }

  function scoreSummary() {
    const answered = stats.answered;
    const weird = answered - stats.normal;
    const weirdPct = answered ? Math.round((weird / answered) * 100) : 0;
    const isWeird = weirdPct >= 50;
    const emoji = weirdPct >= 75 ? "👽" : weirdPct >= 50 ? "🦄" : weirdPct >= 25 ? "🙂" : "😇";
    return { answered, weird, weirdPct, isWeird, emoji };
  }

  function drawScoreImage({ answered, weird, weirdPct, isWeird, emoji }) {
    const W = 1080, H = 1350;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    const mood = isWeird ? "#a855f7" : "#22c55e";
    const moodRGB = isWeird ? "168,85,247" : "34,197,94";

    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 1100);
    g.addColorStop(0, `rgba(${moodRGB},.42)`);
    g.addColorStop(1, `rgba(${moodRGB},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // logo
    ctx.font = `800 46px ${FONT}`;
    const logo = "Am I Weird", lw = ctx.measureText(logo).width, qw = ctx.measureText("?").width;
    const lx = W / 2 - (lw + qw) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#f5f5f5"; ctx.fillText(logo, lx, 130);
    ctx.fillStyle = "#a855f7"; ctx.fillText("?", lx + lw, 130);
    ctx.textAlign = "center";

    ctx.font = `600 46px ${FONT}`;
    ctx.fillStyle = "#cfcfcf";
    ctx.fillText(`I answered all ${answered} questions`, W / 2, 260);

    ctx.font = `200px ${EMOJI_FONT}`;
    ctx.fillText(emoji, W / 2, 520);

    // big percentage
    ctx.font = `900 260px ${FONT}`;
    ctx.fillStyle = mood;
    ctx.fillText(`${weirdPct}%`, W / 2, 820);
    ctx.font = `900 110px ${FONT}`;
    ctx.fillText("weird", W / 2, 940);

    ctx.font = `600 44px ${FONT}`;
    ctx.fillStyle = "#e5e5e5";
    ctx.fillText(`In the minority on ${weird} of ${answered} questions`, W / 2, 1060);

    ctx.font = `700 40px ${FONT}`;
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("How weird are you? Find out ↓", W / 2, H - 100);
    ctx.font = `600 36px ${FONT}`;
    ctx.fillStyle = mood;
    ctx.fillText(location.host || "Am I Weird?", W / 2, H - 50);
    return c;
  }

  let shareFile = null;
  let shareUrl = null;
  let shareText = "";

  function share() {
    if (!current || !lastAnswer) return;
    const { text, url } = buildShareText(current.question_text, lastAnswer.saidYes, lastAnswer.pct);
    openSheet(drawShareImage(current.question_text, lastAnswer), `${text} ${url}`);
  }

  function shareScore() {
    const s = scoreSummary();
    const url = location.origin + location.pathname;
    openSheet(drawScoreImage(s), `I'm ${s.weirdPct}% weird. How weird are you? Find out: ${url}`);
  }

  async function openSheet(canvas, text) {
    shareText = text;
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    if (shareUrl) URL.revokeObjectURL(shareUrl);
    shareUrl = URL.createObjectURL(blob);
    shareFile = new File([blob], "am-i-weird.png", { type: "image/png" });

    $("sheet-img").src = shareUrl;
    $("sheet-save").href = shareUrl;
    const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [shareFile] }));
    $("sheet-share").hidden = !canShareFiles;
    $("sheet-save").className = `btn ${canShareFiles ? "btn-share" : "btn-next"}`;
    $("sheet").hidden = false;
  }

  function closeSheet() { $("sheet").hidden = true; }

  async function shareImage() {
    try {
      await navigator.share({ files: [shareFile], text: shareText });
      closeSheet();
    } catch (e) {
      if (!e || e.name !== "AbortError") toast("Couldn't open sharing. Try Save image instead.");
    }
  }

  async function copyText() {
    const full = shareText;
    if (!full) return;
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = full;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch {}
      ta.remove();
    }
    toast("Copied to clipboard!");
  }

  async function start() {
    show("loading");
    try {
      questions = await fetchQuestions();
      // forget ids for questions that no longer exist
      const ids = new Set(questions.map((q) => q.id));
      seen = new Set([...seen].filter((id) => ids.has(id)));
      save(SEEN_KEY, [...seen]);
      nextQuestion();
    } catch (e) {
      console.error(e);
      show("error-view");
    }
  }

  // ---------- wire up ----------
  $("btn-yes").addEventListener("click", () => answer(true));
  $("btn-no").addEventListener("click", () => answer(false));
  $("btn-next").addEventListener("click", nextQuestion);
  $("btn-share").addEventListener("click", share);
  $("sheet-share").addEventListener("click", shareImage);
  $("sheet-copy").addEventListener("click", copyText);
  $("sheet-close").addEventListener("click", closeSheet);
  $("sheet-close-bg").addEventListener("click", closeSheet);
  $("sheet-save").addEventListener("click", () => toast("Image saved!"));
  $("btn-retry").addEventListener("click", start);
  $("btn-share-score").addEventListener("click", shareScore);
  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!$("sheet").hidden) { if (k === "escape") closeSheet(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || /^(BUTTON|A)$/.test(e.target.tagName)) return;
    if (activeView === "question-view") {
      if (k === "y") answer(true);
      if (k === "n") answer(false);
    } else if (activeView === "result-view" && (k === "enter" || k === " " || k === "arrowright")) {
      e.preventDefault();
      nextQuestion();
    }
  });

  if (DEMO) $("demo-badge").hidden = false;
  updateStreak();
  start();

  // exposed for quick testing
  window.__amiweird = { shareStatement, buildShareText, percents, drawShareImage, drawScoreImage, scoreSummary };
})();
