(function () {
  const COUNTRIES = window.COUNTRIES || [];
  const STORAGE_KEY = "dunya_bayrak_ezber_v1";
  const THEME_KEY = "dunya_bayrak_theme_v1";

  const CONTINENTS = [
    { id: "ALL", label: "Tümü" },
    { id: "Avrupa", label: "Avrupa" },
    { id: "Asya", label: "Asya" },
    { id: "Afrika", label: "Afrika" },
    { id: "Kuzey Amerika", label: "Kuzey Amerika" },
    { id: "Güney Amerika", label: "Güney Amerika" },
    { id: "Okyanusya", label: "Okyanusya" },
    { id: "MISTAKES", label: "Yanlışlarım" },
    { id: "UNMASTERED", label: "Öğrenilmemişler" }
  ];

  const state = {
    mode: "mixed",
    continent: "ALL",
    subregion: "ALL",
    roundSize: "20",
    smartDistractors: true,
    progress: loadProgress(),
    queue: [],
    qIndex: 0,
    currentQ: null,
    answered: false,
    hintLevel: 0,
    showRegionHint: false,
    roundCorrect: 0,
    roundWrong: 0,
    roundMistakes: [],
    sessionCorrect: 0,
    sessionTotal: 0,
    streak: 0,
    studyOrder: COUNTRIES.map(c => c.i),
    revealedIds: new Set()
  };

  // Theme init
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0b1220" : "#f1f5f9");
    const btn = document.getElementById("btnTheme");
    if (btn) btn.textContent = theme === "dark" ? "Açık Tema" : "Koyu Tema";
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
    if (!saved) {
      saved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    applyTheme(saved);
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          mastered: Array.isArray(p.mastered) ? p.mastered : [],
          mistakes: Array.isArray(p.mistakes) ? p.mistakes : [],
          bestStreak: Number(p.bestStreak) || 0
        };
      }
    } catch (_) {}
    return { mastered: [], mistakes: [], bestStreak: 0 };
  }

  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress)); } catch (_) {}
  }

  function flagStyle(c) {
    const px = (c.x / 14) * 100;
    const py = (c.y / 12) * 100;
    return `background-position: ${px.toFixed(4)}% ${py.toFixed(4)}%;`;
  }

  function normalizeTr(str) {
    return String(str || "")
      .replace(/İ/g, "i")
      .replace(/I/g, "i")
      .replace(/ı/g, "i")
      .toLowerCase()
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/ö/g, "o")
      .replace(/ş/g, "s")
      .replace(/ü/g, "u")
      .replace(/â/g, "a")
      .replace(/î/g, "i")
      .replace(/û/g, "u")
      .replace(/ã/g, "a")
      .replace(/é/g, "e")
      .replace(/í/g, "i")
      .replace(/[^a-z0-9]/g, "");
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function checkOpenAnswer(input, country) {
    const norm = normalizeTr(input);
    if (!norm) return { ok: false, exact: false };
    const candidates = [country.t, ...(country.a || [])].map(normalizeTr).filter(Boolean);
    for (const cand of candidates) {
      if (norm === cand) return { ok: true, exact: true };
    }
    for (const cand of candidates) {
      const tol = cand.length >= 9 ? 2 : (cand.length >= 5 ? 1 : 0);
      if (tol > 0 && levenshtein(norm, cand) <= tol) {
        return { ok: true, exact: false };
      }
    }
    return { ok: false, exact: false };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getFilteredPool() {
    const masteredSet = new Set(state.progress.mastered);
    const mistakeSet = new Set(state.progress.mistakes);
    return COUNTRIES.filter(c => {
      if (state.continent === "MISTAKES" && !mistakeSet.has(c.i)) return false;
      if (state.continent === "UNMASTERED" && masteredSet.has(c.i)) return false;
      if (!["ALL", "MISTAKES", "UNMASTERED"].includes(state.continent) && c.c !== state.continent) return false;
      if (state.subregion !== "ALL" && c.s !== state.subregion) return false;
      return true;
    });
  }

  function updateStats() {
    const pool = getFilteredPool();
    document.getElementById("statMastered").textContent = `${state.progress.mastered.length} / ${COUNTRIES.length}`;
    document.getElementById("statPool").textContent = `${pool.length} ülke`;
    const pct = state.sessionTotal > 0 ? Math.round((state.sessionCorrect / state.sessionTotal) * 100) : 0;
    document.getElementById("statSession").textContent = state.sessionTotal > 0
      ? `${state.sessionCorrect} / ${state.sessionTotal} (%${pct})`
      : "0 / 0";
    document.getElementById("statStreak").textContent = `${state.streak} / ${state.progress.bestStreak}`;

    const contLbl = CONTINENTS.find(x => x.id === state.continent)?.label || "Tümü";
    const subLbl = state.subregion === "ALL" ? "Tüm alt bölgeler" : state.subregion;
    document.getElementById("filterSummary").textContent = `${contLbl} • ${subLbl} • ${pool.length} ülke`;
  }

  function renderContinentPills() {
    const wrap = document.getElementById("continentPills");
    const masteredSet = new Set(state.progress.mastered);
    const mistakeSet = new Set(state.progress.mistakes);

    wrap.innerHTML = CONTINENTS.map(item => {
      let count = 0;
      if (item.id === "ALL") count = COUNTRIES.length;
      else if (item.id === "MISTAKES") count = mistakeSet.size;
      else if (item.id === "UNMASTERED") count = COUNTRIES.length - masteredSet.size;
      else count = COUNTRIES.filter(c => c.c === item.id).length;

      const active = state.continent === item.id ? " active" : "";
      return `<button data-cont="${item.id}" type="button" class="cont-pill${active}">${item.label} <span class="pill-cnt">(${count})</span></button>`;
    }).join("");

    wrap.querySelectorAll(".cont-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        state.continent = btn.dataset.cont;
        state.subregion = "ALL";
        renderContinentPills();
        renderSubregionSelect();
        onFilterChanged();
      });
    });
  }

  function renderSubregionSelect() {
    const sel = document.getElementById("subregionSelect");
    const masteredSet = new Set(state.progress.mastered);
    const mistakeSet = new Set(state.progress.mistakes);
    const base = COUNTRIES.filter(c => {
      if (state.continent === "MISTAKES") return mistakeSet.has(c.i);
      if (state.continent === "UNMASTERED") return !masteredSet.has(c.i);
      if (state.continent !== "ALL") return c.c === state.continent;
      return true;
    });
    const counts = {};
    base.forEach(c => { counts[c.s] = (counts[c.s] || 0) + 1; });
    const subs = Object.keys(counts).sort((a, b) => a.localeCompare(b, "tr"));

    if (state.subregion !== "ALL" && !counts[state.subregion]) state.subregion = "ALL";

    sel.innerHTML = `<option value="ALL">Tüm Alt Bölgeler (${base.length})</option>` +
      subs.map(s => `<option value="${s}" ${state.subregion === s ? "selected" : ""}>${s} (${counts[s]})</option>`).join("");
  }

  function renderModeTabs() {
    document.querySelectorAll(".mode-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });
  }

  function onFilterChanged() {
    updateStats();
    if (state.mode === "study") renderStudyGrid();
    else startNewRound();
  }

  function pickQuestionType() {
    if (state.mode !== "mixed") return state.mode;
    const types = ["name_to_flag", "flag_to_name_open", "flag_to_name_mc"];
    return types[Math.floor(Math.random() * types.length)];
  }

  function pickDistractors(target, count = 3) {
    let candidates;
    if (state.smartDistractors) {
      const sameSub = COUNTRIES.filter(c => c.i !== target.i && c.s === target.s);
      const sameCont = COUNTRIES.filter(c => c.i !== target.i && c.c === target.c && c.s !== target.s);
      const others = COUNTRIES.filter(c => c.i !== target.i && c.c !== target.c);
      candidates = [...shuffle(sameSub), ...shuffle(sameCont), ...shuffle(others)];
    } else {
      candidates = shuffle(COUNTRIES.filter(c => c.i !== target.i));
    }
    return candidates.slice(0, count);
  }

  function startNewRound(customPool = null) {
    const pool = customPool || getFilteredPool();
    state.roundCorrect = 0;
    state.roundWrong = 0;
    state.roundMistakes = [];
    state.qIndex = 0;

    document.getElementById("summaryBox").classList.add("hidden");

    if (pool.length === 0) {
      document.getElementById("emptyPoolBox").classList.remove("hidden");
      document.getElementById("questionContent").classList.add("hidden");
      document.getElementById("kbdHint").classList.add("hidden");
      document.getElementById("qCounter").textContent = "0 / 0";
      document.getElementById("qProgressBar").style.width = "0%";
      return;
    }

    document.getElementById("emptyPoolBox").classList.add("hidden");
    document.getElementById("questionContent").classList.remove("hidden");
    document.getElementById("kbdHint").classList.remove("hidden");

    const shuffled = shuffle(pool);
    if (state.roundSize === "infinite" || state.roundSize === "all") {
      state.queue = shuffled;
    } else {
      state.queue = shuffled.slice(0, Math.min(Number(state.roundSize) || 20, shuffled.length));
    }
    loadQuestion();
  }

  function loadQuestion() {
    const pool = getFilteredPool();
    if (state.roundSize === "infinite") {
      if (state.qIndex >= state.queue.length) {
        state.queue = shuffle(pool.length ? pool : COUNTRIES);
        state.qIndex = 0;
      }
    } else if (state.qIndex >= state.queue.length) {
      showSummary();
      return;
    }

    const target = state.queue[state.qIndex];
    const qType = pickQuestionType();
    const options = qType === "flag_to_name_open" ? [] : shuffle([target, ...pickDistractors(target, 3)]);

    state.currentQ = { target, qType, options };
    state.answered = false;
    state.hintLevel = 0;
    state.showRegionHint = false;

    const modeNames = {
      name_to_flag: "İsim → Bayrak (Şıklı)",
      flag_to_name_mc: "Bayrak → İsim (Şıklı)",
      flag_to_name_open: "Bayrak → İsim (Açık Uçlu)"
    };
    document.getElementById("qModeBadge").textContent = modeNames[qType];
    document.getElementById("qRegionBadge").textContent = qType === "name_to_flag"
      ? `${target.c} • ${target.s}`
      : `Kıta: ${target.c}`;

    if (state.roundSize === "infinite") {
      document.getElementById("qCounter").textContent = `Soru #${state.roundCorrect + state.roundWrong + 1} (Sonsuz)`;
      document.getElementById("qProgressBar").style.width = "100%";
    } else {
      document.getElementById("qCounter").textContent = `Soru ${state.qIndex + 1} / ${state.queue.length}`;
      document.getElementById("qProgressBar").style.width = `${Math.round((state.qIndex / state.queue.length) * 100)}%`;
    }

    document.getElementById("feedbackArea").classList.add("hidden");
    renderQuestionBody();
  }

  function renderQuestionBody() {
    const { target, qType, options } = state.currentQ;
    const promptEl = document.getElementById("promptArea");
    const interEl = document.getElementById("interactionArea");

    if (qType === "name_to_flag") {
      promptEl.innerHTML = `
        <div class="prompt-label">Bu ülkenin bayrağı hangisi?</div>
        <div class="prompt-country">${target.t}</div>
        <div class="prompt-sub">${target.c} • ${target.s} • #${target.n}</div>
      `;
      interEl.innerHTML = `
        <div class="choices-flags">
          ${options.map((opt, idx) => `
            <button data-iso="${opt.i}" type="button" class="choice-btn">
              <span class="choice-num">${idx + 1}</span>
              <div class="flag-sprite" style="${flagStyle(opt)}"></div>
              <span class="choice-reveal hidden">${opt.t}</span>
            </button>
          `).join("")}
        </div>
      `;
      interEl.querySelectorAll(".choice-btn").forEach(btn => {
        btn.addEventListener("click", () => handleMcChoice(btn.dataset.iso));
      });
    } else if (qType === "flag_to_name_mc") {
      promptEl.innerHTML = `
        <div class="prompt-label">Bu bayrak hangi ülkeye ait?</div>
        <div class="hero-flag-wrap">
          <div class="flag-sprite" style="${flagStyle(target)}"></div>
        </div>
      `;
      interEl.innerHTML = `
        <div class="choices-names">
          ${options.map((opt, idx) => `
            <button data-iso="${opt.i}" type="button" class="choice-btn name-choice">
              <span class="choice-num-inline">${idx + 1}</span>
              <span class="choice-name-text">${opt.t}</span>
            </button>
          `).join("")}
        </div>
      `;
      interEl.querySelectorAll(".choice-btn").forEach(btn => {
        btn.addEventListener("click", () => handleMcChoice(btn.dataset.iso));
      });
    } else {
      promptEl.innerHTML = `
        <div class="prompt-label">Bayrağın ait olduğu ülkenin adını yaz</div>
        <div class="hero-flag-wrap">
          <div class="flag-sprite" style="${flagStyle(target)}"></div>
        </div>
        <div id="openHintsBox" class="open-hints-line"></div>
      `;
      interEl.innerHTML = `
        <form id="openForm" class="open-form">
          <div class="open-input-row">
            <input id="openInput" type="text" class="open-input" autocomplete="off" spellcheck="false" placeholder="Ülke adını yazıp Enter'a bas..." />
            <button id="btnSubmitOpen" type="submit" class="btn btn-primary">Kontrol Et</button>
          </div>
          <div class="open-actions">
            <button id="btnHintRegion" type="button" class="btn btn-secondary btn-sm">Bölge İpucu</button>
            <button id="btnHintLetter" type="button" class="btn btn-secondary btn-sm">Harf Aç</button>
            <button id="btnPassOpen" type="button" class="btn btn-ghost btn-sm">Pas / Cevabı Gör</button>
          </div>
        </form>
      `;

      const inputEl = document.getElementById("openInput");
      setTimeout(() => inputEl && inputEl.focus(), 40);

      document.getElementById("openForm").addEventListener("submit", e => {
        e.preventDefault();
        if (state.answered) { goNextQuestion(); return; }
        handleOpenSubmit(inputEl.value);
      });
      document.getElementById("btnHintRegion").addEventListener("click", () => {
        if (state.answered) return;
        state.showRegionHint = true;
        updateOpenHints();
        inputEl.focus();
      });
      document.getElementById("btnHintLetter").addEventListener("click", () => {
        if (state.answered) return;
        const cleanLen = target.t.replace(/\s/g, "").length;
        if (state.hintLevel < Math.max(1, cleanLen - 1)) state.hintLevel++;
        updateOpenHints();
        inputEl.focus();
      });
      document.getElementById("btnPassOpen").addEventListener("click", () => {
        if (state.answered) return;
        finalizeAnswer(false, `Pas geçildi. Doğru cevap: <strong>${target.t}</strong> (${target.c} • ${target.s})`);
      });
    }
  }

  function updateOpenHints() {
    const { target } = state.currentQ;
    const parts = [];
    if (state.showRegionHint) parts.push(`Bölge: <strong>${target.c} / ${target.s}</strong>`);
    if (state.hintLevel > 0) {
      let shown = 0;
      const masked = Array.from(target.t).map(ch => {
        if (ch === " " || ch === "-" || ch === ".") return ch;
        shown++;
        return shown <= state.hintLevel ? ch : "_";
      }).join(" ");
      parts.push(`İpucu: <span class="hint-mask">${masked}</span>`);
    }
    const box = document.getElementById("openHintsBox");
    if (box) box.innerHTML = parts.join(" &nbsp;•&nbsp; ");
  }

  function handleMcChoice(chosenIso) {
    if (state.answered) return;
    const { target } = state.currentQ;
    const isCorrect = chosenIso === target.i;

    document.querySelectorAll("#interactionArea .choice-btn").forEach(btn => {
      btn.disabled = true;
      const reveal = btn.querySelector(".choice-reveal");
      if (reveal) reveal.classList.remove("hidden");
      if (btn.dataset.iso === target.i) btn.classList.add("is-correct");
      else if (btn.dataset.iso === chosenIso && !isCorrect) btn.classList.add("is-wrong");
      else btn.classList.add("is-dim");
    });

    const msg = isCorrect
      ? `Doğru! <strong>${target.t}</strong> (${target.c} • ${target.s})`
      : `Yanlış. Doğru cevap: <strong>${target.t}</strong> (${target.c} • ${target.s})`;
    finalizeAnswer(isCorrect, msg);
  }

  function handleOpenSubmit(val) {
    const { target } = state.currentQ;
    const res = checkOpenAnswer(val, target);
    const inputEl = document.getElementById("openInput");
    if (inputEl) {
      inputEl.readOnly = true;
      inputEl.classList.add(res.ok ? "is-correct" : "is-wrong");
    }
    document.getElementById("btnSubmitOpen").disabled = true;

    let msg;
    if (res.ok && res.exact) msg = `Doğru! <strong>${target.t}</strong> (${target.c} • ${target.s})`;
    else if (res.ok) msg = `Kabul edildi (ufak yazım farkı)! Doğru yazılış: <strong>${target.t}</strong> (${target.c} • ${target.s})`;
    else msg = `Yanlış. Doğru cevap: <strong>${target.t}</strong> (${target.c} • ${target.s})`;
    finalizeAnswer(res.ok, msg);
  }

  function finalizeAnswer(isCorrect, messageHtml) {
    state.answered = true;
    const { target } = state.currentQ;
    state.sessionTotal++;

    if (isCorrect) {
      state.sessionCorrect++;
      state.roundCorrect++;
      state.streak++;
      if (state.streak > state.progress.bestStreak) state.progress.bestStreak = state.streak;
      state.progress.mistakes = state.progress.mistakes.filter(id => id !== target.i);
      if (!state.progress.mastered.includes(target.i)) state.progress.mastered.push(target.i);
    } else {
      state.roundWrong++;
      state.streak = 0;
      if (!state.roundMistakes.some(x => x.i === target.i)) state.roundMistakes.push(target);
      if (!state.progress.mistakes.includes(target.i)) state.progress.mistakes.push(target.i);
    }
    saveProgress();
    updateStats();
    renderContinentPills();

    const fb = document.getElementById("feedbackArea");
    fb.className = "feedback-box " + (isCorrect ? "is-correct" : "is-wrong");
    document.getElementById("feedbackText").innerHTML = messageHtml;
    updateMasteredToggleBtn();
  }

  function updateMasteredToggleBtn() {
    const btn = document.getElementById("btnToggleMasteredQ");
    if (!state.currentQ) return;
    const isM = state.progress.mastered.includes(state.currentQ.target.i);
    btn.textContent = isM ? "✓ Öğrenildi" : "Öğrendim İşaretle";
  }

  function goNextQuestion() {
    state.qIndex++;
    loadQuestion();
  }

  function showSummary() {
    document.getElementById("questionContent").classList.add("hidden");
    document.getElementById("kbdHint").classList.add("hidden");
    document.getElementById("qProgressBar").style.width = "100%";
    document.getElementById("summaryBox").classList.remove("hidden");

    const total = state.roundCorrect + state.roundWrong;
    const pct = total ? Math.round((state.roundCorrect / total) * 100) : 0;
    document.getElementById("sumCorrect").textContent = state.roundCorrect;
    document.getElementById("sumWrong").textContent = state.roundWrong;
    document.getElementById("sumPct").textContent = `%${pct}`;
    document.getElementById("summarySubtitle").textContent = pct >= 90
      ? "Harika gidiyorsun! Bu bölgede neredeyse kusursuzsun."
      : pct >= 70
        ? "Çok iyi ilerleme! Yanlışları bir kez daha tekrar edersen oturur."
        : "Güzel ısınma! Yanlış yapılan bayrakları tekrarlayarak hızla ezberleyebilirsin.";

    const wrap = document.getElementById("sumMistakesWrap");
    const list = document.getElementById("sumMistakesList");
    const retryBtn = document.getElementById("btnRetryMistakes");

    if (state.roundMistakes.length > 0) {
      wrap.classList.remove("hidden");
      retryBtn.classList.remove("hidden");
      list.innerHTML = state.roundMistakes.map(c => `
        <div class="mistake-card">
          <div class="flag-sprite" style="${flagStyle(c)}"></div>
          <div class="mistake-title">${c.t}</div>
          <div class="mistake-sub">${c.s}</div>
        </div>
      `).join("");
    } else {
      wrap.classList.add("hidden");
      retryBtn.classList.add("hidden");
    }
  }

  function renderStudyGrid() {
    const pool = getFilteredPool();
    const q = normalizeTr(document.getElementById("studySearch").value);
    const hideNames = document.getElementById("chkHideNames").checked;
    const masteredSet = new Set(state.progress.mastered);

    const poolById = new Map(pool.map(c => [c.i, c]));
    const ordered = state.studyOrder
      .map(id => poolById.get(id))
      .filter(Boolean)
      .filter(c => {
        if (!q) return true;
        return normalizeTr(c.t).includes(q) || normalizeTr(c.s).includes(q) || normalizeTr(c.c).includes(q) || normalizeTr(c.i).includes(q);
      });

    document.getElementById("studyCount").textContent = `${ordered.length} ülke`;
    const grid = document.getElementById("studyGrid");

    if (ordered.length === 0) {
      grid.innerHTML = `<div class="muted-text" style="grid-column:1/-1;text-align:center;padding:32px;">Aramana veya filtrene uyan ülke bulunamadı.</div>`;
      return;
    }

    grid.innerHTML = ordered.map(c => {
      const isM = masteredSet.has(c.i);
      const isRev = !hideNames || state.revealedIds.has(c.i);
      return `
        <div data-iso="${c.i}" class="flip-card">
          <div class="flip-head">
            <span>#${c.n} • ${c.i}</span>
            <button data-master="${c.i}" type="button" class="master-btn ${isM ? "is-mastered" : ""}" title="Öğrendim / Kaldır">${isM ? "✓" : "+"}</button>
          </div>
          <div class="flag-sprite" style="${flagStyle(c)}"></div>
          <div class="flip-body">
            ${isRev
              ? `<div class="flip-name">${c.t}</div><div class="flip-sub">${c.s}</div>`
              : `<div class="flip-hidden">İsmi görmek için tıkla</div>`
            }
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll(".flip-card").forEach(card => {
      card.addEventListener("click", e => {
        if (e.target.closest(".master-btn") || !hideNames) return;
        const iso = card.dataset.iso;
        if (state.revealedIds.has(iso)) state.revealedIds.delete(iso);
        else state.revealedIds.add(iso);
        renderStudyGrid();
      });
    });

    grid.querySelectorAll(".master-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const iso = btn.dataset.master;
        if (state.progress.mastered.includes(iso)) {
          state.progress.mastered = state.progress.mastered.filter(x => x !== iso);
        } else {
          state.progress.mastered.push(iso);
          state.progress.mistakes = state.progress.mistakes.filter(x => x !== iso);
        }
        saveProgress();
        updateStats();
        renderContinentPills();
        renderStudyGrid();
      });
    });
  }

  // Event bindings
  document.getElementById("btnTheme").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    const next = cur === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
    applyTheme(next);
  });

  document.getElementById("btnToggleFilters").addEventListener("click", () => {
    document.getElementById("filterPanel").classList.toggle("collapsed-mobile");
  });

  document.querySelectorAll(".mode-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      renderModeTabs();
      if (state.mode === "study") {
        document.getElementById("quizStage").classList.add("hidden");
        document.getElementById("studyStage").classList.remove("hidden");
        renderStudyGrid();
      } else {
        document.getElementById("studyStage").classList.add("hidden");
        document.getElementById("quizStage").classList.remove("hidden");
        startNewRound();
      }
    });
  });

  document.getElementById("subregionSelect").addEventListener("change", e => {
    state.subregion = e.target.value;
    onFilterChanged();
  });
  document.getElementById("roundSizeSelect").addEventListener("change", e => {
    state.roundSize = e.target.value;
    if (state.mode !== "study") startNewRound();
  });
  document.getElementById("chkSmartDistractors").addEventListener("change", e => {
    state.smartDistractors = e.target.checked;
  });
  document.getElementById("btnResetProgress").addEventListener("click", () => {
    state.progress = { mastered: [], mistakes: [], bestStreak: 0 };
    state.sessionCorrect = 0;
    state.sessionTotal = 0;
    state.streak = 0;
    saveProgress();
    renderContinentPills();
    renderSubregionSelect();
    onFilterChanged();
  });

  document.getElementById("btnRestartRound").addEventListener("click", () => startNewRound());
  document.getElementById("btnNewRound").addEventListener("click", () => startNewRound());
  document.getElementById("btnRetryMistakes").addEventListener("click", () => {
    if (state.roundMistakes.length > 0) startNewRound(state.roundMistakes.slice());
  });
  document.getElementById("btnShowAll").addEventListener("click", () => {
    state.continent = "ALL";
    state.subregion = "ALL";
    renderContinentPills();
    renderSubregionSelect();
    onFilterChanged();
  });
  document.getElementById("btnNextQ").addEventListener("click", () => goNextQuestion());
  document.getElementById("btnToggleMasteredQ").addEventListener("click", () => {
    if (!state.currentQ) return;
    const iso = state.currentQ.target.i;
    if (state.progress.mastered.includes(iso)) {
      state.progress.mastered = state.progress.mastered.filter(x => x !== iso);
    } else {
      state.progress.mastered.push(iso);
    }
    saveProgress();
    updateStats();
    renderContinentPills();
    updateMasteredToggleBtn();
  });

  document.getElementById("studySearch").addEventListener("input", () => renderStudyGrid());
  document.getElementById("chkHideNames").addEventListener("change", () => {
    state.revealedIds.clear();
    renderStudyGrid();
  });
  document.getElementById("btnShuffleStudy").addEventListener("click", () => {
    state.studyOrder = shuffle(state.studyOrder);
    renderStudyGrid();
  });

  window.addEventListener("keydown", e => {
    if (state.mode === "study" || !state.currentQ) return;
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") {
      if (e.key === "Enter" && state.answered) {
        e.preventDefault();
        goNextQuestion();
      }
      return;
    }
    if (!state.answered && state.currentQ.qType !== "flag_to_name_open") {
      if (["1", "2", "3", "4"].includes(e.key)) {
        const opt = state.currentQ.options[Number(e.key) - 1];
        if (opt) handleMcChoice(opt.i);
      }
    } else if (state.answered && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      goNextQuestion();
    }
  });

  // Register PWA Service Worker (when served over http/https)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // Collapse filters by default on narrow phones so question stays above the fold
  if (window.innerWidth <= 680) {
    document.getElementById("filterPanel").classList.add("collapsed-mobile");
  }

  initTheme();
  renderModeTabs();
  renderContinentPills();
  renderSubregionSelect();
  updateStats();
  startNewRound();
})();
