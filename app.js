(() => {
  "use strict";

  const STORAGE_KEY = "mayuan-travel-kit:v1";
  const TOTAL = 571;
  const FONT_OPTIONS = [
    ["small", "小"],
    ["medium", "标准"],
    ["large", "大"],
    ["xlarge", "特大"],
  ];
  const FONT_LABELS = Object.fromEntries(FONT_OPTIONS);
  const FONT_VALUES = new Set(FONT_OPTIONS.map(([value]) => value));
  const TYPE_PRIOR = { single: 0.25, multiple: 0.12, judge: 0.46, fill: 0.08 };
  const TYPE_LABELS = { single: "单项选择题", multiple: "多项选择题", judge: "判断题", fill: "填空题" };
  const app = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  const svg = (body, viewBox = "0 0 24 24") =>
    `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    home: svg('<path d="M3.5 10.7 12 3.4l8.5 7.3"/><path d="M5.6 9.4v10.1h12.8V9.4"/><path d="M9.5 19.5v-5.7h5v5.7"/>'),
    book: svg('<path d="M4.2 5.2c2.8-.7 5.3-.2 7.8 1.3 2.5-1.5 5-2 7.8-1.3v13.2c-2.8-.6-5.3-.1-7.8 1.4-2.5-1.5-5-2-7.8-1.4z"/><path d="M12 6.5v13.3"/>'),
    wrong: svg('<path d="M7.2 3.8h9.6a2 2 0 0 1 2 2v14.4l-6.8-3.4-6.8 3.4V5.8a2 2 0 0 1 2-2Z"/><path d="m9.5 8.8 5 5m0-5-5 5"/>'),
    star: svg('<path d="m12 3.3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9z"/>'),
    arrowRight: svg('<path d="M5 12h14m-5.5-5.5L19 12l-5.5 5.5"/>'),
    chevronLeft: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
    chevronRight: svg('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>'),
    search: svg('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.2 4.2"/>'),
    card: svg('<rect x="3.5" y="4.2" width="17" height="15.6" rx="2.5"/><path d="M8 8.5h.01M12 8.5h.01M16 8.5h.01M8 12.2h.01M12 12.2h.01M16 12.2h.01M8 15.9h.01M12 15.9h.01M16 15.9h.01"/>'),
    shuffle: svg('<path d="M4 7h2.2c4.2 0 5.4 10 9.8 10H20m-4.5-3.5L20 17l-4.5 3.5M4 17h2.2c1.3 0 2.3-1 3.2-2.3M14.1 8.9c.6-.9 1.3-1.9 2.1-1.9H20m-4.5-3.5L20 7l-4.5 3.5"/>'),
    eye: svg('<path d="M2.5 12s3.5-6.2 9.5-6.2 9.5 6.2 9.5 6.2-3.5 6.2-9.5 6.2S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>'),
    check: svg('<path d="m5 12.5 4.3 4.2L19.2 6.8"/>'),
    download: svg('<path d="M12 3.5v11m0 0 4-4m-4 4-4-4M4 17.2v2.3h16v-2.3"/>'),
    reset: svg('<path d="M4.5 10.5A7.5 7.5 0 1 1 6.2 17"/><path d="M4.5 5.8v4.7h4.7"/>'),
  };

  let bank = null;
  let official = null;
  let questions = [];
  let byIndex = new Map();
  let searchCache = new Map();
  let toastTimer = null;
  let lastFocus = null;

  const defaultState = () => ({
    version: 1,
    records: {},
    favorites: [],
    lastIndex: 1,
    installDismissed: false,
    fontSize: "medium",
  });

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!parsed || typeof parsed !== "object") return defaultState();
      return {
        ...defaultState(),
        ...parsed,
        records: parsed.records && typeof parsed.records === "object" ? parsed.records : {},
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter(Number.isInteger) : [],
      fontSize: FONT_VALUES.has(parsed.fontSize) ? parsed.fontSize : "medium",
      };
    } catch (_) {
      return defaultState();
    }
  }

  let state = loadState();
  const ui = {
    view: "home",
    session: null,
    sheetOpen: false,
    searchQuery: "",
    installPrompt: null,
    predictionOpen: false,
    fontOpen: false,
  };

  function applyPreferences() {
    document.documentElement.dataset.readingSize = FONT_VALUES.has(state.fontSize) ? state.fontSize : "medium";
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Private browsing or full storage: the current session still works in memory.
    }
  }

  function escapeHtml(value = "") {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function toast(message, practice = false) {
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.toggle("on-practice", practice);
    toastEl.classList.add("show");
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function fmtPercent(numerator, denominator) {
    return denominator ? Math.round((numerator / denominator) * 100) : 0;
  }

  function stats() {
    let answered = 0, mastered = 0, correctAttempts = 0, attempts = 0, wrongCount = 0;
    const byType = { single: { answered: 0, total: 0 }, multiple: { answered: 0, total: 0 }, judge: { answered: 0, total: 0 }, fill: { answered: 0, total: 0 } };
    for (const q of questions) {
      byType[q.type].total++;
      const r = state.records[q.index];
      if (!r || !r.attempts) continue;
      answered++;
      byType[q.type].answered++;
      if (r.everCorrect) mastered++;
      correctAttempts += r.correct || 0;
      attempts += r.attempts || 0;
      if (r.lastCorrect === false) wrongCount++;
    }
    return { answered, mastered, attempts, wrongCount, accuracy: fmtPercent(correctAttempts, attempts), byType };
  }

  function prediction() {
    const perType = {};
    for (const type of Object.keys(TYPE_LABELS)) perType[type] = { sum: 0, total: 0, answered: 0, mastered: 0 };
    let probabilitySum = 0;
    let varianceSum = 0;
    let coverageSum = 0;
    for (const q of questions) {
      const r = state.records[q.index];
      let p = TYPE_PRIOR[q.type];
      if (r?.attempts > 0) {
        coverageSum++;
        if (r.everCorrect) {
          if (r.firstCorrect === true) p = 0.90;
          else if (r.firstCorrect === false) p = r.lastCorrect ? 0.78 : 0.68;
          else if ((r.wrong || 0) === 0 && (r.correct || 0) > 0) p = 0.88;
          else p = r.lastCorrect ? 0.76 : 0.66;
          if (r.attempts > 3 && r.lastCorrect === false) p -= 0.06;
        } else {
          p = r.attempts >= 2 ? 0.18 : 0.22;
        }
      }
      probabilitySum += p;
      varianceSum += p * (1 - p);
      const bucket = perType[q.type];
      bucket.sum += p;
      bucket.total++;
      if (r?.attempts > 0) {
        bucket.answered++;
        if (r.everCorrect) bucket.mastered++;
      }
    }
    const coverage = coverageSum / TOTAL;
    const score = Math.round((probabilitySum / TOTAL) * 100);
    const margin = Math.round(7 + 18 * (1 - coverage));
    const low = Math.max(0, score - margin);
    const high = Math.min(100, score + margin);
    let confidence = "初步估算";
    let confidenceNote = "样本还少，波动会比较大";
    if (coverage >= 0.85) {
      confidence = "高可信";
      confidenceNote = "已覆盖几乎全部题库";
    } else if (coverage >= 0.55) {
      confidence = "较可靠";
      confidenceNote = "大部分题库已有作答记录";
    } else if (coverage >= 0.2) {
      confidence = "参考估算";
      confidenceNote = "趋势渐清晰，继续扩大覆盖面";
    }
    const breakdown = Object.keys(TYPE_LABELS).map(type => ({
      type,
      label: TYPE_LABELS[type],
      ...perType[type],
      rate: Math.round((perType[type].sum / perType[type].total) * 100),
    }));
    const weakest = [...breakdown].sort((a, b) => a.rate - b.rate || (a.answered / a.total) - (b.answered / b.total))[0];
    return {
      unlocked: coverageSum >= 10,
      remaining: Math.max(0, 10 - coverageSum),
      answered: coverageSum,
      coverage,
      coveragePct: Math.round(coverage * 100),
      score,
      low,
      high,
      margin,
      confidence,
      confidenceNote,
      breakdown,
      weakest,
    };
  }

  function wrongIndices() {
    return questions.filter(q => state.records[q.index]?.lastCorrect === false).map(q => q.index);
  }

  function favoriteIndices() {
    return questions.filter(q => state.favorites.includes(q.index)).map(q => q.index);
  }

  function nextUnanswered(after = 1) {
    return (
      questions.find(q => q.index >= after && !(state.records[q.index]?.attempts > 0)) ||
      questions.find(q => !(state.records[q.index]?.attempts > 0)) ||
      byIndex.get(Math.min(Math.max(state.lastIndex || 1, 1), TOTAL))
    );
  }

  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function officialFor(index) {
    return official.answers[String(index)];
  }

  function normalizedFill(value) {
    return String(value ?? "")
      .normalize("NFKC")
      .trim()
      .replace(/^[“”"'‘’《》]+|[“”"'‘’《》]+$/g, "")
      .replace(/[\s\u3000]+/g, "")
      .replace(/[。；;，,、]+$/g, "")
      .toLowerCase();
  }

  function displayAnswer(q, ans) {
    if (q.type === "judge") return ans.answer[0] === "T" ? "正确" : "错误";
    return ans.answer.join(q.type === "fill" ? " / " : "");
  }

  function displayUserAnswer(q, values) {
    if (!values || !values.length) return "未作答";
    if (q.type === "judge") return values[0] === "T" ? "正确" : "错误";
    if (q.type === "fill") return values.join(" / ");
    return [...values].sort().join("");
  }

  function officialAnswerHtml(q, ans, compact = false) {
    if (q.type !== "fill") {
      return `<span class="official-label">官方答案</span><b>${escapeHtml(displayAnswer(q, ans))}</b>`;
    }
    const chips = ans.answer.map((text, i) => `<span class="blank-chip">[${i + 1}] ${escapeHtml(text)}</span>`).join("");
    const note = ans.orderSwapAllowed ? `<div class="fill-note">官方说明：各空答案顺序可互换</div>` : "";
    return `${compact ? "" : '<span class="official-label">官方答案</span>'}${chips}${note}`;
  }

  function emptyAttempt() {
    return { selected: [], fillValues: [], result: null, correct: null, saved: false };
  }

  function startSession(mode, indices, pos = 0, title = "") {
    if (!indices || !indices.length) {
      toast("这里暂时还没有题目");
      return;
    }
    const safePos = Math.min(Math.max(pos, 0), indices.length - 1);
    const q = byIndex.get(indices[safePos]);
    state.lastIndex = q.index;
    saveState();
    ui.session = {
      mode,
      title: title || modeTitle(mode),
      indices: [...indices],
      pos: safePos,
      review: mode === "review",
      scrollToTop: true,
      ...emptyAttempt(),
      fillValues: q.type === "fill" ? Array(q.blanks).fill("") : [],
    };
    ui.view = "practice";
    ui.sheetOpen = false;
    ui.predictionOpen = false;
    ui.fontOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function modeTitle(mode) {
    return {
      sequence: "顺序练习",
      random: "随机练习",
      review: "背题速览",
      wrong: "错题本",
      favorite: "收藏夹",
      search: "搜索结果",
      type: "专项练习",
    }[mode] || "题库练习";
  }

  function currentQuestion() {
    return byIndex.get(ui.session.indices[ui.session.pos]);
  }

  function resetAttemptForCurrent() {
    const q = currentQuestion();
    Object.assign(ui.session, emptyAttempt(), {
      fillValues: q.type === "fill" ? Array(q.blanks).fill("") : [],
    });
    state.lastIndex = q.index;
    saveState();
  }

  function move(delta) {
    if (!ui.session) return;
    const s = ui.session;
    const next = s.pos + delta;
    if (next < 0) return;
    if (next >= s.indices.length) {
      toast(s.mode === "wrong" ? "错题复习完成，答对的题已自动移出" : "这一轮完成啦");
      goHome();
      return;
    }
    s.pos = next;
    resetAttemptForCurrent();
    s.scrollToTop = true;
    ui.sheetOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function jumpTo(pos) {
    const s = ui.session;
    if (!s || pos < 0 || pos >= s.indices.length) return;
    s.pos = pos;
    resetAttemptForCurrent();
    s.scrollToTop = true;
    ui.sheetOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function goHome() {
    ui.view = "home";
    ui.session = null;
    ui.sheetOpen = false;
    ui.fontOpen = false;
    ui.predictionOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function render() {
    if (!bank) return;
    if (ui.view === "practice" && ui.session) {
      const previousScroll = document.querySelector(".practice-content")?.scrollTop || 0;
      app.innerHTML = renderPractice();
      afterPracticeRender(previousScroll);
    } else {
      app.innerHTML = renderHome();
      bindSearchInput();
    }
  }

  function bottomNav(active) {
    const items = [
      ["home", "首页", ICON.home],
      ["practice", "刷题", ICON.book],
      ["wrong", "错题", ICON.wrong],
      ["favorite", "收藏", ICON.star],
    ];
    return `<nav class="bottom-nav" aria-label="主导航">${items
      .map(([key, label, icon]) => `<button class="nav-btn ${active === key ? "active" : ""}" data-nav="${key}" aria-label="${label}">${icon}<span>${label}</span></button>`)
      .join("")}</nav>`;
  }

  function renderHome() {
    const st = stats();
    const pred = prediction();
    const next = nextUnanswered(state.lastIndex || 1);
    const pct = Math.round((st.answered / TOTAL) * 100);
    const favoriteCount = favoriteIndices().length;
    const typeInfo = [
      ["single", "单项选择题", "single", "选择"],
      ["multiple", "多项选择题", "multiple", "多选"],
      ["judge", "判断题", "judge", "判断"],
      ["fill", "填空题", "fill", "填空"],
    ];
    const continueTitle = st.answered ? `继续刷题 · 下一题 #${next.index}` : "开始顺序练习";
    const continueSub = st.answered
      ? `已练 ${st.answered} 题 · 还剩 ${TOTAL - st.answered} 题未练`
      : `共 571 题 · 官方答案 · 离线可用`;

    return `
      <div class="app-shell">
        <main class="screen home-screen">
          <header class="hero">
            <div class="hero-top">
              <div class="brand"><span class="brand-seal">马</span><span>随身题库 · 期末冲刺</span></div>
              ${ui.installPrompt ? `<button class="install-btn" data-action="install">${ICON.download} 安装到手机</button>` : ""}
            </div>
            <h1>马克思主义基本原理</h1>
            <p class="hero-sub">2026 秋 · 离线刷题工具</p>
            <div class="hero-panel">
              <div class="ring" style="--p:${pct}">
                <div class="ring-inner">
                  <div class="ring-value">${st.answered}<small>/${TOTAL}</small></div>
                  <div class="ring-label">已练过</div>
                </div>
              </div>
              <div class="hero-stats">
                <div class="hero-stat-main"><strong>${st.mastered}</strong><span>题已答对，稳稳拿下</span></div>
                <div class="mini-stats">
                  <div class="mini-stat"><b>${st.accuracy}%</b><span>累计正确率</span></div>
                  <div class="mini-stat"><b>${st.wrongCount}</b><span>本机错题</span></div>
                </div>
              </div>
            </div>
          </header>

          <div class="home-body">
            <p class="eyebrow">YOUR NEXT MOVE</p>
            <button class="continue-card" data-action="resume">
              <span class="continue-icon">${ICON.book}</span>
              <span class="continue-copy"><strong>${continueTitle}</strong><p>${continueSub}</p></span>
              <span class="round-arrow">${ICON.arrowRight}</span>
            </button>

            <button class="forecast-card ${pred.unlocked ? "is-ready" : "is-locked"}" data-action="open-prediction">
              <span class="forecast-top">
                <span class="forecast-title"><span class="forecast-icon">≈</span><span><small>EXAM FORECAST</small><strong>考试得分预测</strong></span></span>
                <span class="forecast-open">${pred.unlocked ? "查看报告" : "查看进度"} ${ICON.chevronRight}</span>
              </span>
              ${pred.unlocked
                ? `<span class="forecast-result"><span class="forecast-score">${pred.score}<small>分</small></span><span class="forecast-copy"><strong>可能落在 ${pred.low}–${pred.high} 分</strong><small>${pred.confidence} · ${pred.confidenceNote}</small></span></span>`
                : `<span class="forecast-locked"><span><strong>再做 ${pred.remaining} 题，解锁你的预测分</strong><small>已记录 ${pred.answered} / 10 题样本</small></span><span class="forecast-progress"><i style="width:${Math.min(100, pred.answered * 10)}%"></i></span></span>`}
              <span class="forecast-foot"><span>按刷题覆盖率和掌握程度动态估算</span><span>仅供参考</span></span>
            </button>

            <div class="section-head"><h2>换个刷法</h2><span>进度只保存在这台手机</span></div>
            <div class="quick-grid">
              <button class="quick-btn" data-nav="random"><span class="quick-icon gold">${ICON.shuffle}</span><strong>随机练习</strong><small>打乱顺序</small></button>
              <button class="quick-btn" data-nav="review"><span class="quick-icon wine">${ICON.eye}</span><strong>背题速览</strong><small>直接看答案</small></button>
              <button class="quick-btn" data-nav="wrong"><span class="quick-icon green">${ICON.wrong}</span><strong>错题本</strong><small>${st.wrongCount ? `${st.wrongCount} 题待消化` : "还没错题"}</small></button>
              <button class="quick-btn" data-nav="favorite"><span class="quick-icon blue">${ICON.star}</span><strong>收藏夹</strong><small>${favoriteCount ? `${favoriteCount} 题常回看` : "点亮星标"}</small></button>
            </div>

            <div class="section-head"><h2>题型专项</h2><span>点击某一题型集中练</span></div>
            <div class="type-grid">
              ${typeInfo.map(([type, label, cls, short]) => {
                const item = st.byType[type];
                const p = Math.round((item.answered / item.total) * 100);
                return `<button class="type-card ${cls}" data-start-type="${type}">
                  <div class="type-top"><span class="type-dot ${cls}"></span><h3>${label}</h3><span class="type-total">${item.total}题</span></div>
                  <div class="type-bar"><i style="width:${p}%"></i></div>
                  <div class="type-foot"><span>${short}专项</span><span><b>${item.answered}</b> / ${item.total} 已练</span></div>
                </button>`;
              }).join("")}
            </div>

            <div class="pref-card">
              <div class="pref-title"><span class="pref-icon">Aa</span><div><strong>刷题字体</strong><small>当前：${FONT_LABELS[state.fontSize]} · 实时生效</small></div></div>
              <div class="font-segment" role="group" aria-label="刷题字体大小">${FONT_OPTIONS.map(([value, label]) => `<button class="${state.fontSize === value ? "active" : ""}" data-set-font="${value}" aria-pressed="${state.fontSize === value}">${label}</button>`).join("")}</div>
            </div>

            <div class="section-head"><h2>搜一个知识点</h2><span>题干、选项都能搜</span></div>
            <div class="search-box">
              ${ICON.search}
              <input id="searchInput" class="search-input" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="比如：实践、剩余价值、矛盾…" value="${escapeHtml(ui.searchQuery)}" aria-label="搜索题目">
              <button class="search-clear" id="searchClear" data-action="clear-search" aria-label="清空搜索">×</button>
            </div>
            <div id="searchResults" class="search-results" aria-live="polite"></div>

            <div class="source-note">
              <span class="verified">✓</span>
              <div><strong>571 / 571 题，全部使用 LMS 官方答案</strong>
              <p>2026-12-15 从已登录的题库逐题采集并核验，不是 AI 推测。题面与答案已打包离线，之后打开不再需要学校网络；你的练习记录与错题本独立保存在本机。</p></div>
            </div>
          </div>
        </main>
        ${bottomNav("home")}
        ${ui.predictionOpen ? renderPredictionSheet(pred) : ""}
      </div>`;
  }

  function renderPredictionSheet(pred) {
    const mastered = pred.breakdown.reduce((sum, item) => sum + item.mastered, 0);
    const weak = pred.weakest;
    const weakLeft = weak.total - weak.answered;
    return `<div class="sheet-overlay prediction-overlay" data-action="overlay-close">
      <section class="sheet prediction-sheet" role="dialog" aria-modal="true" aria-label="考试得分预测">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>考试得分预测</h2><button class="sheet-close" data-action="close-prediction" aria-label="关闭预测报告">×</button></div>
        ${pred.unlocked ? `<div class="prediction-body">
          <div class="pred-hero">
            <div class="pred-number-wrap"><span>当前估算分</span><div class="pred-number">${pred.score}<small>/ 100</small></div></div>
            <div class="pred-summary"><span class="pred-confidence">${pred.confidence}</span><strong>预计区间 ${pred.low}–${pred.high} 分</strong><p>${pred.confidenceNote}</p></div>
          </div>
          <div class="score-scale" aria-label="预测区间 ${pred.low} 到 ${pred.high} 分">
            <span class="pass-mark" style="left:60%"><i>60 及格线</i></span>
            <span class="score-range" style="left:${pred.low}%;width:${pred.high - pred.low}%"></span>
            <span class="score-pin" style="left:${pred.score}%"></span>
          </div>
          <div class="scale-labels"><span>0</span><span>100</span></div>
          <div class="pred-metrics">
            <div><strong>${pred.coveragePct}%</strong><span>题库覆盖率</span></div>
            <div><strong>${pred.answered}<small>/${TOTAL}</small></strong><span>已练过</span></div>
            <div><strong>${mastered}<small>/${TOTAL}</small></strong><span>答对过</span></div>
          </div>
          <div class="pred-section-title"><h3>分题型估算</h3><span>估算正确率</span></div>
          <div class="pred-breakdown">
            ${pred.breakdown.map(item => `<div class="pred-row ${item.type}">
              <div class="pred-row-head"><span><i class="type-dot ${item.type}"></i><b>${item.label}</b></span><strong>${item.rate}%</strong></div>
              <div class="pred-row-bar"><i style="width:${item.rate}%"></i></div>
              <div class="pred-row-foot"><span>已练 ${item.answered}/${item.total}</span><span>答对过 ${item.mastered} 题</span></div>
            </div>`).join("")}
          </div>
          <div class="pred-tip">
            <div><span>优先补强</span><strong>${weak.label}</strong></div>
            <p>${weakLeft > 0 ? `还有 ${weakLeft} 题没练，先把覆盖补起来，提分通常最快。` : "已经全部练过，建议用错题本回看易错点，保持题感。"}</p>
            <button class="btn btn-sm btn-gold" data-start-type="${weak.type}">去练${weak.label} ${ICON.arrowRight}</button>
          </div>
          <div class="pred-method"><strong>这个分数怎么来的？</strong><p>首次就答对按约 90% 掌握度估算；做错后订正掌握按 68%–78%；只答错按 18%–22%；未练题按各题型随机基线计入。练得越全，区间越窄。</p><small>这是根据本机刷题表现生成的参考估算，不是官方模考，也不保证最终考试成绩。</small></div>
          <button class="btn btn-primary pred-go" data-action="resume">继续刷题 ${ICON.arrowRight}</button>
        </div>` : `<div class="pred-locked-sheet">
          <div class="pred-locked-orb">≈</div>
          <h3>还差 ${pred.remaining} 题解锁预测</h3>
          <p>至少完成 <b>10 道不同题目</b> 的练习，我们才能根据你的覆盖率和掌握程度给出一个相对有参考意义的分数区间。</p>
          <div class="pred-unlock-track"><i style="width:${Math.min(100, pred.answered * 10)}%"></i></div>
          <span>当前进度 ${pred.answered} / 10</span>
          <button class="btn btn-primary" data-action="resume">开始刷题 ${ICON.arrowRight}</button>
        </div>`}
      </section>
    </div>`;
  }

  function searchMatches(query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    if (searchCache.has(needle)) return searchCache.get(needle);
    const hits = questions.filter(q => {
      const haystack = `${q.stem} ${q.options.map(o => o.text).join(" ")}`.toLowerCase();
      return needle.split(/\s+/).every(part => haystack.includes(part));
    });
    searchCache.set(needle, hits);
    return hits;
  }

  function searchResultsHtml(query) {
    if (!query.trim()) return "";
    const hits = searchMatches(query);
    if (!hits.length) return `<div class="search-hint">没有找到“${escapeHtml(query.trim())}”，试试只搜关键词。</div>`;
    const shown = hits.slice(0, 24);
    return `<div class="search-hint">找到 ${hits.length} 题${hits.length > shown.length ? ` · 先展示前 ${shown.length} 题` : ""}</div>` +
      shown.map(q => `<button class="search-hit" data-open-search="${q.index}"><span class="hit-no">#${q.index} · ${q.typeLabel}</span><span class="hit-text">${escapeHtml(q.stem)}</span></button>`).join("");
  }

  function bindSearchInput() {
    const input = document.getElementById("searchInput");
    const results = document.getElementById("searchResults");
    const clear = document.getElementById("searchClear");
    if (!input || !results) return;
    const update = () => {
      ui.searchQuery = input.value;
      results.innerHTML = searchResultsHtml(input.value);
      if (clear) clear.style.display = input.value ? "block" : "none";
    };
    input.addEventListener("input", update);
    update();
  }

  function optionClass(q, ans, s, id) {
    const officialLetters = q.type === "single" || q.type === "multiple" ? ans.answer : ans.answer[0] === "T" ? ["T"] : ["F"];
    if (s.review) return officialLetters.includes(id) ? "correct locked" : "dim locked";
    if (s.result) {
      if (officialLetters.includes(id)) return "correct locked";
      if (s.selected.includes(id)) return "wrong locked";
      return "dim locked";
    }
    return (s.selected.includes(id) ? "selected " : "") + (q.type === "multiple" ? "multi " : "");
  }

  function renderOptions(q, ans, s) {
    if (q.type === "judge") {
      return `<div class="judge-list">${q.options.map(o => {
        const cls = optionClass(q, ans, s, o.id);
        const symbol = o.id === "T" ? "✓" : "×";
        return `<button class="option judge-option ${cls}" data-option="${o.id}" ${s.result || s.review ? "disabled" : ""}>
          <span class="judge-symbol">${symbol}</span><span class="option-text">${escapeHtml(o.text)}</span>
        </button>`;
      }).join("")}</div>`;
    }
    return `<div class="option-list" role="${q.type === "multiple" ? "group" : "radiogroup"}" aria-label="选项">${q.options.map(o => {
      const cls = optionClass(q, ans, s, o.id);
      const locked = s.result || s.review;
      const mark = cls.includes("correct") ? "✓" : cls.includes("wrong") ? "×" : "";
      return `<button class="option ${cls}" data-option="${o.id}" aria-pressed="${s.selected.includes(o.id)}" ${locked ? "disabled" : ""}>
        <span class="option-letter">${escapeHtml(o.id)}</span><span class="option-text">${escapeHtml(o.text)}</span>${mark ? `<span class="option-mark">${mark}</span>` : ""}
      </button>`;
    }).join("")}</div>`;
  }

  function renderFill(q, ans, s) {
    const locked = s.review || !!s.result;
    const rows = Array.from({ length: q.blanks }, (_, i) => {
      const value = s.review ? ans.answer[i] : (s.fillValues[i] || "");
      let cls = locked ? "correct" : "";
      if (s.result && s.result !== "correct") cls = "wrong";
      return `<label class="fill-row ${cls}">
        <span class="blank-no">[${i + 1}]</span>
        <input type="text" inputmode="text" autocomplete="off" maxlength="120" value="${escapeHtml(value)}" placeholder="在这里填写答案" data-fill-index="${i}" aria-label="第 ${i + 1} 空" ${locked ? "disabled" : ""}>
      </label>`;
    }).join("");
    return `<div class="fill-wrap">${rows}${q.blanks > 1 && !s.review && !s.result ? `<p class="fill-note">按空格子依次填写；提交后会自动比对官方答案。</p>` : ""}</div>`;
  }

  function renderFeedback(q, ans, s) {
    if (s.review || !s.result) return "";
    const pending = s.result === "pending";
    const correct = s.result === "correct";
    const symbol = pending ? "?" : correct ? "✓" : "×";
    const title = pending ? "自动比对没匹配上" : correct ? "回答正确！" : "这题答错了，记下考点";
    const sub = pending ? "填空题允许同义表达，请对照官方答案自评。" : correct ? "漂亮，这个知识点已经拿下。" : "别急，看一眼正确答案，下一遍就会更稳。";
    const userText = displayUserAnswer(q, q.type === "fill" ? s.fillValues : s.selected);
    return `<section class="feedback ${pending ? "pending" : correct ? "correct" : "wrong"}" aria-live="polite">
      <div class="feedback-head"><span class="feedback-symbol">${symbol}</span><div><div class="feedback-title">${title}</div><p class="feedback-sub">${sub}</p></div></div>
      <div class="official-answer">${officialAnswerHtml(q, ans)}</div>
      ${pending ? `<div class="self-check"><button class="btn btn-sm btn-soft-green" data-action="self-right">我写对了，算正确</button><button class="btn btn-sm btn-soft-red" data-action="self-wrong">记入错题</button></div>` : `<div class="answer-compare"><span>你的答案：<b>${escapeHtml(userText)}</b></span><span>官方答案：<b>${escapeHtml(displayAnswer(q, ans))}</b></span></div>`}
    </section>`;
  }

  function renderSheet(s) {
    const cells = s.indices.map((idx, pos) => {
      const r = state.records[idx];
      let cls = "";
      if (r?.attempts) cls = r.lastCorrect ? "correct" : "wrong";
      else if (r && r.lastCorrect === false) cls = "wrong";
      if (pos === s.pos) cls += " current";
      return `<button class="sheet-cell ${cls}" data-jump="${pos}" aria-label="第 ${pos + 1} 题，原题库第 ${idx} 题">${idx}</button>`;
    }).join("");
    return `<div class="sheet-overlay" data-action="overlay-close">
      <section class="sheet" role="dialog" aria-modal="true" aria-label="答题卡">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>答题卡 · ${s.indices.length} 题</h2><button class="sheet-close" data-action="close-sheet" aria-label="关闭答题卡">×</button></div>
        <div class="sheet-legend"><span class="legend-item"><i class="legend-dot correct"></i>答对</span><span class="legend-item"><i class="legend-dot wrong"></i>答错</span><span class="legend-item"><i class="legend-dot"></i>未练</span></div>
        <div class="sheet-grid">${cells}</div>
      </section>
    </div>`;
  }

  function renderFontSheet() {
    return `<div class="sheet-overlay font-overlay" data-action="overlay-close">
      <section class="sheet font-sheet" role="dialog" aria-modal="true" aria-label="刷题字体设置">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>刷题字体</h2><button class="sheet-close" data-action="close-font" aria-label="关闭字体设置">×</button></div>
        <p class="font-lead">只调整刷题时的题干、选项、填空和答案文字；首页与学习记录不受影响。</p>
        <div class="font-preview"><span class="badge single">单选题</span><p>生产关系一定要适合生产力发展状况的规律。</p><div><i>A</i><span>生产力决定生产关系</span></div></div>
        <div class="font-grid" role="group" aria-label="选择字体大小">
          ${FONT_OPTIONS.map(([value, label]) => `<button class="${state.fontSize === value ? "active" : ""}" data-set-font="${value}" aria-pressed="${state.fontSize === value}"><span style="font-size:${{ small: 15, medium: 18, large: 21, xlarge: 24 }[value]}px">Aa</span><strong>${label}</strong></button>`).join("")}
        </div>
        <p class="font-current">当前：<b>${FONT_LABELS[state.fontSize]}</b>${state.fontSize === "xlarge" ? " · 答案较长时可在题卡内上下滑动" : " · 选好即可继续答题"}</p>
        <button class="btn btn-primary" data-action="close-font">完成</button>
      </section>
    </div>`;
  }

  function renderPractice() {
    const s = ui.session;
    const q = currentQuestion();
    const ans = officialFor(q.index);
    const revealed = s.review || !!s.result;
    const starred = state.favorites.includes(q.index);
    const progress = ((s.pos + 1) / s.indices.length) * 100;
    const typeClass = q.type;
    const modeBadge = s.review ? "背题模式" : s.title;
    const plainStem = escapeHtml(q.stem).replaceAll("\n", "<br>");
    const isMulti = q.type === "multiple";
    const isFill = q.type === "fill";
    const fillReady = isFill && s.fillValues.every(v => v.trim().length > 0);
    const submitText = isMulti ? `提交答案${s.selected.length ? `（已选 ${s.selected.length} 项）` : ""}` : "提交答案";
    const canSubmit = isMulti ? s.selected.length > 0 : fillReady;
    const isLast = s.pos === s.indices.length - 1;
    const contentLoad = (q.stem + q.options.map(option => option.text).join("")).replace(/\s/g, "").length;
    const densityClass = [
      contentLoad >= 180 ? "ultra-dense" : contentLoad >= 110 ? "dense" : "",
      q.type === "multiple" && q.stem.length >= 180 ? "material-dense" : "",
    ].filter(Boolean).join(" ");
    const mainFooter = revealed
      ? `<button class="btn btn-primary" data-action="next">${isLast ? (s.review ? "完成速览" : "完成练习") : "下一题"}${isLast ? "" : ` ${ICON.arrowRight}`}</button>`
      : `<button class="btn btn-ghost" data-action="open-sheet">${ICON.card}<span>答题卡 · ${s.pos + 1}/${s.indices.length}</span></button>`;
    const rightFooter = revealed
      ? `<button class="footer-side" data-action="open-sheet" aria-label="打开答题卡">${ICON.card}<span>答题卡</span></button>`
      : `<button class="footer-side" data-action="next" aria-label="跳过到下一题">${ICON.chevronRight}<span>${isLast ? "完成" : "跳过"}</span></button>`;
    const footerDots = revealed ? "" : `<div class="footer-dots" aria-hidden="true">${s.indices.slice(0, 12).map((idx, pos) => {
      const r = state.records[idx];
      return `<button class="${pos === s.pos ? "current" : ""}" tabindex="-1"></button>`;
    }).join("")}</div>`;

    return `<div class="app-shell">
      <main class="screen practice-screen">
        <header class="practice-top">
          <button class="icon-btn" data-action="home" aria-label="返回首页">${ICON.chevronLeft}</button>
          <div class="practice-heading"><strong>${escapeHtml(modeBadge)}</strong><small>${s.indices.length === TOTAL ? "2026秋马原 · 571题" : `本轮共 ${s.indices.length} 题 · 官方答案`}</small></div>
          <div class="practice-actions">
            <button class="icon-btn font-toggle" data-action="open-font" aria-label="调整刷题字体">Aa</button>
            <button class="icon-btn star ${starred ? "active" : ""}" data-action="toggle-star" aria-label="${starred ? "取消收藏" : "收藏这道题"}">${ICON.star}</button>
          </div>
        </header>
        <div class="progress-track" aria-label="练习进度"><i style="width:${progress}%"></i></div>
        <div class="practice-content">
          <div class="q-meta">
            <span class="badge ${typeClass}">${escapeHtml(q.typeLabel)}</span>
            ${s.review ? `<span class="badge review">答案已展开</span>` : ""}
            <span class="q-origin">本轮 ${s.pos + 1}/${s.indices.length} · 原题库 #${q.index}</span>
          </div>
          <article class="question-card ${densityClass}" aria-label="第 ${s.pos + 1} 题">
            <h1 class="question-stem ${q.type === "judge" ? "judge-stem" : ""}">${plainStem}</h1>
            ${isFill ? renderFill(q, ans, s) : renderOptions(q, ans, s)}
            ${(isMulti || isFill) && !revealed ? `<div class="submit-wrap"><button class="btn btn-primary" data-action="submit" ${canSubmit ? "" : "disabled"}>${submitText}</button></div>` : ""}
          </article>
          ${s.review ? `<section class="review-answer"><div class="official-answer">${officialAnswerHtml(q, ans)}</div></section>` : renderFeedback(q, ans, s)}
        </div>
        <footer class="practice-footer" aria-label="题目导航">
          <button class="footer-side" data-action="prev" ${s.pos === 0 ? "disabled" : ""} aria-label="上一题">${ICON.chevronLeft}<span>上一题</span></button>
          <div class="footer-main">${mainFooter}${footerDots}</div>
          ${rightFooter}
        </footer>
        ${ui.sheetOpen ? renderSheet(s) : ""}
        ${ui.fontOpen ? renderFontSheet() : ""}
      </main>
    </div>`;
  }

  function afterPracticeRender(previousScroll = 0) {
    const s = ui.session;
    const content = document.querySelector(".practice-content");
    if (s?.scrollToTop) {
      s.scrollToTop = false;
      if (content) content.scrollTop = 0;
    } else if (content && previousScroll) {
      content.scrollTop = previousScroll;
    }
    if (s?.scrollToFeedback) {
      s.scrollToFeedback = false;
      requestAnimationFrame(() => {
        document.querySelector(".feedback, .review-answer")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  }

  function submitCurrent(selfAssessment = null) {
    const s = ui.session;
    if (!s || s.review) return;
    if (s.result && (selfAssessment === null || s.result !== "pending")) return;
    const q = currentQuestion();
    const ans = officialFor(q.index);
    let correct = false;
    if (q.type === "single" || q.type === "judge") {
      if (!s.selected.length) return;
      correct = s.selected[0] === ans.answer[0];
    } else if (q.type === "multiple") {
      if (!s.selected.length) return;
      correct = [...s.selected].sort().join("") === [...ans.answer].sort().join("");
    } else if (q.type === "fill") {
      if (!s.fillValues.every(v => v.trim().length > 0)) return;
      const mine = s.fillValues.map(normalizedFill);
      const expected = ans.answer.map(normalizedFill);
      correct = ans.orderSwapAllowed
        ? JSON.stringify([...mine].sort()) === JSON.stringify([...expected].sort())
        : mine.every((v, i) => v === expected[i]);
      if (selfAssessment === null && !correct) {
        s.result = "pending";
        s.pendingAutoCorrect = false;
        s.scrollToFeedback = true;
        render();
        return;
      }
      if (selfAssessment !== null) correct = selfAssessment;
    }

    const values = q.type === "fill" ? [...s.fillValues] : [...s.selected];
    if (!s.saved) {
      const r = state.records[q.index] || { attempts: 0, correct: 0, wrong: 0, everCorrect: false, firstCorrect: null };
      const isFirstAttempt = !(r.attempts > 0);
      r.attempts = (r.attempts || 0) + 1;
      if (isFirstAttempt) r.firstCorrect = correct;
      if (correct) {
        r.correct = (r.correct || 0) + 1;
        r.everCorrect = true;
      } else {
        r.wrong = (r.wrong || 0) + 1;
      }
      r.lastCorrect = correct;
      r.lastAnswer = displayUserAnswer(q, values);
      r.lastAt = new Date().toISOString();
      state.records[q.index] = r;
      state.lastIndex = q.index;
      s.saved = true;
      saveState();
    }
    s.correct = correct;
    s.result = correct ? "correct" : "wrong";
    s.scrollToFeedback = true;
    render();
  }

  function chooseOption(id) {
    const s = ui.session;
    if (!s || s.review || s.result) return;
    const q = currentQuestion();
    if (q.type === "multiple") {
      if (s.selected.includes(id)) s.selected = s.selected.filter(x => x !== id);
      else s.selected = [...s.selected, id].sort();
      render();
      return;
    }
    s.selected = [id];
    submitCurrent();
  }

  function toggleStar() {
    const q = currentQuestion();
    if (!q) return;
    if (state.favorites.includes(q.index)) {
      state.favorites = state.favorites.filter(x => x !== q.index);
      toast("已取消收藏", true);
    } else {
      state.favorites = [...state.favorites, q.index].sort((a, b) => a - b);
      toast("已加入收藏夹", true);
    }
    saveState();
    const y = window.scrollY;
    render();
    requestAnimationFrame(() => window.scrollTo(0, y));
  }

  async function handleNav(target) {
    const active = ui.view === "practice" ? ui.session?.mode : "home";
    if (target === "home") return goHome();
    if (target === "practice") return startSession("sequence", questions.map(q => q.index), nextUnanswered(1).index - 1, "顺序练习");
    if (target === "random") return startSession("random", shuffle(questions.map(q => q.index)), 0, "随机练习");
    if (target === "review") return startSession("review", questions.map(q => q.index), nextUnanswered(1).index - 1, "背题速览");
    if (target === "wrong") {
      const ids = wrongIndices();
      if (!ids.length) {
        ui.view = "empty-wrong";
        ui.session = null;
        window.scrollTo(0, 0);
        app.innerHTML = renderEmpty("wrong");
        return;
      }
      return startSession("wrong", ids, 0, "错题本");
    }
    if (target === "favorite") {
      const ids = favoriteIndices();
      if (!ids.length) {
        ui.view = "empty-favorite";
        ui.session = null;
        window.scrollTo(0, 0);
        app.innerHTML = renderEmpty("favorite");
        return;
      }
      return startSession("favorite", ids, 0, "收藏夹");
    }
    if (target === "random") return startSession("random", shuffle(questions.map(q => q.index)), 0, "随机练习");
    if (target === "sequence") return startSession("sequence", questions.map(q => q.index), nextUnanswered(1).index - 1, "顺序练习");
    if (active) toast("正在前往…");
  }

  function renderEmpty(kind) {
    const isWrong = kind === "wrong";
    return `<div class="app-shell"><main class="screen">
      <header class="subpage-head"><p class="eyebrow">${isWrong ? "WRONG BOOK" : "FAVORITES"}</p><h1>${isWrong ? "错题本" : "收藏夹"}</h1></header>
      <div class="empty-card">
        <div class="empty-illustration">${isWrong ? "✓" : "☆"}</div>
        <h2>${isWrong ? "这里还干干净净" : "还没有收藏的题"}</h2>
        <p>${isWrong ? "刷题时答错的题会自动来到这里；复习后答对，它就会自动移出。去做几题试试手感吧。" : "遇到容易混、总要回看的题，点右上角的星标收藏，它就只属于你的重点本。"}</p>
        <button class="btn btn-primary" data-nav="practice">去刷题 ${ICON.arrowRight}</button>
      </div>
    </main>${bottomNav(isWrong ? "wrong" : "favorite")}</div>`;
  }

  async function handleClick(event) {
    if (!bank) return;
    const option = event.target.closest("[data-option]");
    if (option) return chooseOption(option.dataset.option);
    const jump = event.target.closest("[data-jump]");
    if (jump) return jumpTo(Number(jump.dataset.jump));
    const nav = event.target.closest("[data-nav]");
    if (nav) return handleNav(nav.dataset.nav);
    const startType = event.target.closest("[data-start-type]");
    if (startType) {
      const type = startType.dataset.startType;
      const list = questions.filter(q => q.type === type);
      const label = list[0]?.typeLabel || "专项";
      return startSession("type", list.map(q => q.index), 0, `${label}专项`);
    }
    const hit = event.target.closest("[data-open-search]");
    if (hit) {
      const index = Number(hit.dataset.openSearch);
      const matches = searchMatches(ui.searchQuery);
      const pos = Math.max(0, matches.findIndex(q => q.index === index));
      return startSession("search", matches.map(q => q.index), pos, "搜索结果");
    }
    const fontChoice = event.target.closest("[data-set-font]");
    if (fontChoice) {
      const size = fontChoice.dataset.setFont;
      if (FONT_VALUES.has(size)) {
        state.fontSize = size;
        saveState();
        applyPreferences();
        render();
      }
      return;
    }
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (action === "resume" || action === "sequence") {
      const q = nextUnanswered(1);
      return startSession("sequence", questions.map(x => x.index), q.index - 1, "顺序练习");
    }
    if (action === "home") return goHome();
    if (action === "next") return move(1);
    if (action === "prev") return move(-1);
    if (action === "open-sheet") {
      ui.sheetOpen = true;
      ui.fontOpen = false;
      return render();
    }
    if (action === "close-sheet") {
      ui.sheetOpen = false;
      return render();
    }
    if (action === "open-prediction") {
      ui.predictionOpen = true;
      return render();
    }
    if (action === "close-prediction") {
      ui.predictionOpen = false;
      return render();
    }
    if (action === "open-font") {
      ui.fontOpen = true;
      ui.sheetOpen = false;
      return render();
    }
    if (action === "close-font") {
      ui.fontOpen = false;
      return render();
    }
    if (action === "overlay-close" && event.target.classList.contains("sheet-overlay")) {
      ui.sheetOpen = false;
      ui.fontOpen = false;
      ui.predictionOpen = false;
      return render();
    }
    if (action === "submit") return submitCurrent();
    if (action === "self-right") return submitCurrent(true);
    if (action === "self-wrong") return submitCurrent(false);
    if (action === "toggle-star") return toggleStar();
    if (action === "clear-search") {
      ui.searchQuery = "";
      const input = document.getElementById("searchInput");
      if (input) {
        input.value = "";
        input.dispatchEvent(new Event("input"));
        input.focus();
      }
      return;
    }
    if (action === "install" && ui.installPrompt) {
      ui.installPrompt.prompt();
      try { await ui.installPrompt.userChoice; } catch (_) {}
      ui.installPrompt = null;
      render();
    }
  }

  function handleInput(event) {
    const input = event.target.closest("[data-fill-index]");
    if (!input || !ui.session) return;
    const i = Number(input.dataset.fillIndex);
    ui.session.fillValues[i] = input.value;
    const button = document.querySelector('[data-action="submit"]');
    if (button) {
      const ready = ui.session.fillValues.every(v => v.trim().length > 0);
      button.disabled = !ready;
    }
  }

  function handleKey(event) {
    if (event.key === "Escape" && (ui.sheetOpen || ui.fontOpen || ui.predictionOpen)) {
      ui.sheetOpen = false;
      ui.fontOpen = false;
      ui.predictionOpen = false;
      render();
    }
  }

  async function boot() {
    try {
      const [bankResponse, answerResponse] = await Promise.all([
        fetch("./data/questions.min.json"),
        fetch("./data/official-answers.min.json"),
      ]);
      if (!bankResponse.ok || !answerResponse.ok) throw new Error("题库文件加载失败");
      [bank, official] = await Promise.all([bankResponse.json(), answerResponse.json()]);
      questions = bank.questions;
      byIndex = new Map(questions.map(q => [q.index, q]));
      if (questions.length !== TOTAL || Object.keys(official.answers).length !== TOTAL) throw new Error("题库校验失败");
      // Drop any stale or malformed local records without touching valid progress.
      for (const key of Object.keys(state.records)) if (!byIndex.has(Number(key))) delete state.records[key];
      state.favorites = [...new Set(state.favorites.filter(i => byIndex.has(i)))];
      render();
    } catch (error) {
      console.error(error);
      app.innerHTML = `<div class="boot-screen"><div class="boot-seal">!</div><p class="boot-title">题库没能加载出来，请刷新重试。</p><button class="btn btn-primary" onclick="location.reload()">重新加载</button></div>`;
    }
  }

  app.addEventListener("click", handleClick);
  app.addEventListener("input", handleInput);
  document.addEventListener("keydown", handleKey);

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    ui.installPrompt = event;
    if (ui.view === "home") render();
  });
  window.addEventListener("appinstalled", () => {
    ui.installPrompt = null;
    if (ui.view === "home") render();
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(err => console.warn("离线缓存注册失败", err)));
  }

  applyPreferences();
  boot();
})();
