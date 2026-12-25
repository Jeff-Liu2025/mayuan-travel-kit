(() => {
  "use strict";

  const STORAGE_KEY = "mayuan-travel-kit:v1";
  const TOTAL = 571;
  const STATE_VERSION = 4;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const MINUTE_MS = 60 * 1000;
  const REVIEW_INTERVALS = [10 * MINUTE_MS, DAY_MS, 3 * DAY_MS, 7 * DAY_MS, 14 * DAY_MS];
  const REVIEW_LABELS = ["刚答错", "初步记住", "短期巩固", "长期巩固", "已掌握"];
  const NEW_QUESTION_BUFFER_DAYS = 7;
  const FINAL_RECALL_BUFFER_DAYS = 2;
  const REASONS = ["概念不熟", "审题不清", "易混选项", "记忆偏差", "其他"];
  const MOCK_PRESETS = [
    { count: 20, minutes: 12, label: "快速热身" },
    { count: 50, minutes: 30, label: "半程模考" },
    { count: 100, minutes: 60, label: "全真模考" },
  ];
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
  const SCOPE_LABELS = { unseen: "跳过已练", zero: "0星题", one: "1星题", two: "2星题", three: "3星题", under3: "未满三星", wrong: "只做错题", all: "全部题目" };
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
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2v5.2l3.3 1.9"/>'),
    target: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3"/>'),
    timer: svg('<circle cx="12" cy="13" r="7.8"/><path d="M12 9v4.2l2.7 1.6M9.2 2.8h5.6M12 2.8v2.4M18.4 6.2l1.6-1.6"/>'),
    note: svg('<path d="M5 3.8h11.5L20 7.3v12.9H5z"/><path d="M8 9h7M8 12.5h7M8 16h4.5"/>'),
    vibrate: svg('<rect x="8" y="4.5" width="8" height="15" rx="2"/><path d="M4.5 8.5v7M2 10.2v3.6M19.5 8.5v7M22 10.2v3.6"/>'),
    sound: svg('<path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z"/><path d="M15.2 9a4.2 4.2 0 0 1 0 6M17.7 6.5a7.6 7.6 0 0 1 0 11"/>'),
  };

  let bank = null;
  let official = null;
  let questions = [];
  let byIndex = new Map();
  let topicBank = null;
  let questionTopics = new Map();
  let searchCache = new Map();
  let toastTimer = null;
  let mockTimerHandle = null;
  let migratedState = false;
  let audioContext = null;

  const defaultState = () => ({
    version: STATE_VERSION,
    records: {},
    favorites: [],
    lastIndex: 1,
    installDismissed: false,
    fontSize: "medium",
    feedback: { haptics: true, sounds: false },
    errorMode: false,
    examDate: null,
    examSetupDismissed: false,
    notes: {},
    mockHistory: [],
    activeMock: null,
    lastMockReport: null,
    randomRounds: {},
    randomCounters: {},
  });

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!parsed || typeof parsed !== "object") return defaultState();
      const base = {
        ...defaultState(),
        ...parsed,
        records: parsed.records && typeof parsed.records === "object" ? parsed.records : {},
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter(Number.isInteger) : [],
        fontSize: FONT_VALUES.has(parsed.fontSize) ? parsed.fontSize : "medium",
        examDate: typeof parsed.examDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate) ? parsed.examDate : null,
        examSetupDismissed: parsed.examSetupDismissed === true,
        feedback: {
          haptics: parsed.feedback?.haptics !== false,
          sounds: parsed.feedback?.sounds === true,
        },
        errorMode: parsed.errorMode === true,
        notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
        mockHistory: Array.isArray(parsed.mockHistory) ? parsed.mockHistory.slice(-10) : [],
        activeMock: parsed.activeMock && typeof parsed.activeMock === "object" ? parsed.activeMock : null,
        lastMockReport: parsed.lastMockReport && typeof parsed.lastMockReport === "object" ? parsed.lastMockReport : null,
        randomRounds: parsed.randomRounds && typeof parsed.randomRounds === "object" ? parsed.randomRounds : {},
        randomCounters: parsed.randomCounters && typeof parsed.randomCounters === "object" ? parsed.randomCounters : {},
      };
      if ((parsed.version || 1) < STATE_VERSION) migratedState = true;
      base.version = STATE_VERSION;
      for (const [key, record] of Object.entries(base.records)) {
        if (!record || typeof record !== "object" || !(record.attempts > 0)) continue;
        if (!record.review || !Number.isFinite(record.review.dueAt)) {
          const at = Date.parse(record.lastAt) || Date.now();
          const stage = record.lastCorrect === false ? 0 : 1;
          record.review = {
            stage,
            dueAt: at + REVIEW_INTERVALS[stage],
            updatedAt: at,
            lapses: record.lastCorrect === false ? Math.max(1, record.wrong || 1) : record.wrong || 0,
          };
        } else {
          record.review.stage = Math.max(0, Math.min(4, Number(record.review.stage) || 0));
          record.review.dueAt = Number(record.review.dueAt);
          record.review.lapses = Number(record.review.lapses) || 0;
        }
        if ((parsed.version || 1) < 4) {
          const correctCount = Math.min(3, Math.max(0, Number(record.correct) || 0));
          const stars = record.lastCorrect === false ? Math.max(0, correctCount - 1) : correctCount;
          record.mastery = {
            stars,
            maxStars: correctCount,
            updatedAt: Date.parse(record.lastAt) || Date.now(),
            lastDelta: 0,
          };
        } else if (!record.mastery || !Number.isFinite(record.mastery.stars)) {
          const correctCount = Math.min(3, Math.max(0, Number(record.correct) || 0));
          record.mastery = {
            stars: record.lastCorrect === false ? Math.max(0, correctCount - 1) : correctCount,
            maxStars: correctCount,
            updatedAt: Date.parse(record.lastAt) || Date.now(),
            lastDelta: 0,
          };
        } else {
          record.mastery.stars = Math.max(0, Math.min(3, Number(record.mastery.stars) || 0));
          record.mastery.maxStars = Math.max(record.mastery.stars, Math.min(3, Number(record.mastery.maxStars) || 0));
          record.mastery.lastDelta = Number(record.mastery.lastDelta) || 0;
        }
        base.records[key] = record;
      }
      for (const [key, note] of Object.entries(base.notes)) {
        if (!note || typeof note !== "object") {
          delete base.notes[key];
          continue;
        }
        note.reason = REASONS.includes(note.reason) ? note.reason : "";
        note.text = typeof note.text === "string" ? note.text.slice(0, 200) : "";
        if (!note.reason && !note.text) delete base.notes[key];
      }
      return base;
    } catch (_) {
      return defaultState();
    }
  }

  let state = loadState();
  if (migratedState) saveState();
  const ui = {
    view: "home",
    session: null,
    sheetOpen: false,
    searchQuery: "",
    homeScrollY: 0,
    installPrompt: null,
    predictionOpen: false,
    fontOpen: false,
    sprintSetupOpen: false,
    mockSetupOpen: false,
    mockSheetOpen: false,
    wrongFilter: "all",
    reasonFilterOpen: false,
    examSetupOpen: false,
    noteModeOpen: false,
    feedbackOpen: false,
    scopeOpen: false,
  };

  function applyPreferences() {
    document.documentElement.dataset.readingSize = FONT_VALUES.has(state.fontSize) ? state.fontSize : "medium";
  }

  function tone(ctx, frequency, startAt, duration, type = "sine", peak = 0.075) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.02);
  }

  function playFeedbackSound(correct) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      if (!audioContext) audioContext = new AudioCtor();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const now = audioContext.currentTime + 0.01;
      if (correct) {
        tone(audioContext, 659.25, now, 0.11, "sine", 0.065);
        tone(audioContext, 880, now + 0.095, 0.17, "sine", 0.075);
      } else {
        tone(audioContext, 311.13, now, 0.15, "triangle", 0.07);
        tone(audioContext, 233.08, now + 0.14, 0.2, "triangle", 0.065);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function triggerAnswerFeedback(correct, manual = false) {
    let delivered = false;
    if (state.feedback.haptics && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(correct ? [24] : [36, 55, 36]);
        delivered = true;
      } catch (_) {}
    }
    if (state.feedback.sounds && playFeedbackSound(correct)) delivered = true;
    if (manual && !delivered) {
      if (!state.feedback.haptics && !state.feedback.sounds) toast("请先开启振动或音效");
      else if (state.feedback.haptics && typeof navigator.vibrate !== "function") toast("这个浏览器不支持振动，可以开启音效试试");
      else toast("当前设备暂时无法播放反馈");
    }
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

  function endOfLocalDay(timestamp = Date.now()) {
    const d = new Date(timestamp);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }

  function parseDateKey(key) {
    if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    const [year, month, day] = key.split("-").map(Number);
    const date = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
  }

  function dateKeyOf(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function daysBetweenLocal(fromDate, toDate) {
    const a = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    const b = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
    return Math.round((b - a) / DAY_MS);
  }

  function examStartAt() {
    return parseDateKey(state.examDate)?.getTime() || null;
  }

  function finalRecallAt() {
    const exam = examStartAt();
    if (!exam) return null;
    const date = new Date(exam);
    date.setDate(date.getDate() - FINAL_RECALL_BUFFER_DAYS);
    date.setHours(19, 0, 0, 0);
    return date.getTime();
  }

  function examAdjustedDue(normalDueAt, fromAt) {
    const examDate = parseDateKey(state.examDate);
    const examStart = examDate?.getTime();
    if (!examStart) return normalDueAt;
    const fromDay = new Date(fromAt);
    fromDay.setHours(0, 0, 0, 0);
    const daysLeft = daysBetweenLocal(fromDay, examDate);
    if (daysLeft < 0) return normalDueAt;
    let recallTarget = finalRecallAt();
    const quickRecall = fromAt + 45 * MINUTE_MS;
    if (recallTarget <= fromAt + REVIEW_INTERVALS[0]) recallTarget = quickRecall;
    return normalDueAt > recallTarget ? recallTarget : normalDueAt;
  }

  function rescheduleReviewsForExam() {
    for (const record of Object.values(state.records)) {
      if (!record?.review) continue;
      const base = Number(record.review.updatedAt) || Date.parse(record.lastAt) || Date.now();
      const interval = REVIEW_INTERVALS[Math.max(0, Math.min(4, record.review.stage))];
      record.review.dueAt = examAdjustedDue(base + interval, base);
    }
  }

  function examInfo(now = Date.now()) {
    const examDate = parseDateKey(state.examDate);
    if (!examDate) return null;
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const daysLeft = daysBetweenLocal(today, examDate);
    const unseen = questions.filter(q => !(state.records[q.index]?.attempts > 0)).length;
    let phase = "steady";
    let phaseLabel = "打基础";
    if (daysLeft < 0) {
      phase = "expired";
      phaseLabel = "待更新";
    } else if (daysLeft === 0) {
      phase = "today";
      phaseLabel = "今天考试";
    } else if (daysLeft <= 2) {
      phase = "rescue";
      phaseLabel = "极限抢救";
    } else if (daysLeft <= NEW_QUESTION_BUFFER_DAYS) {
      phase = "sprint";
      phaseLabel = "考前冲刺";
    } else if (daysLeft <= 21) {
      phase = "build";
      phaseLabel = "记忆加固";
    }
    const studyDays = daysLeft > 0 ? (daysLeft > NEW_QUESTION_BUFFER_DAYS ? daysLeft - NEW_QUESTION_BUFFER_DAYS : daysLeft) : 0;
    const dailyNew = unseen > 0 && studyDays > 0 ? Math.ceil(unseen / studyDays) : 0;
    let advice;
    if (daysLeft < 0) advice = "考试日期已经过去，点右上角更新下一次考试日期。";
    else if (daysLeft === 0) advice = "今天考试。只快速回看错题笔记和已掌握题，不再开新题。";
    else if (unseen === 0) advice = "571 题新题已经全部练过。接下来按待复习节奏回看，并用限时模考保持题感。";
    else if (daysLeft <= 2) advice = `只剩 ${daysLeft} 天，还有 ${unseen} 题没练。不要再平均刷完题库：先看错题笔记与待复习，再做一套模考找盲区；智能冲刺已切换为复习优先。`;
    else if (daysLeft <= NEW_QUESTION_BUFFER_DAYS && dailyNew > 60) advice = `只剩 ${daysLeft} 天，还有 ${unseen} 题未练，不适合平均硬刷。建议用智能冲刺抓到期复习和薄弱点，再用模考核查盲区，新题只补重点。`;
    else if (daysLeft > NEW_QUESTION_BUFFER_DAYS && dailyNew > 60) advice = `距考试只剩 ${daysLeft} 天，还有 ${unseen} 题未练。现在不适合平均硬刷，建议先用智能冲刺抓薄弱点和到期复习，再用模考查漏。`;
    else if (daysLeft > NEW_QUESTION_BUFFER_DAYS) advice = `还有 ${unseen} 题未练。建议每天新练约 ${dailyNew} 题，把新题收尾安排在考前一周，最后 7 天主攻复习和模考。`;
    else advice = `进入考前冲刺：还有 ${unseen} 题未练。建议每天新练约 ${dailyNew} 题，同时保证待复习和一套模考，不必机械追求全部刷完。`;
    return {
      dateKey: state.examDate,
      daysLeft,
      unseen,
      dailyNew,
      phase,
      phaseLabel,
      advice,
      dateLabel: examDate.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "short" }),
    };
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function formatSpan(ms) {
    if (ms <= 0) return "现在";
    if (ms < 60 * MINUTE_MS) return `${Math.max(1, Math.ceil(ms / MINUTE_MS))} 分钟后`;
    if (ms < DAY_MS) return `${Math.max(1, Math.round(ms / (60 * MINUTE_MS)))} 小时后`;
    return `${Math.max(1, Math.round(ms / DAY_MS))} 天后`;
  }

  function updateReview(record, correct, at = Date.now()) {
    const old = record.review || { stage: correct ? 0 : 0, lapses: 0 };
    let stage;
    if (correct) {
      stage = Math.min(4, (record.review ? old.stage : 0) + 1);
    } else {
      stage = 0;
    }
    const normalDueAt = at + REVIEW_INTERVALS[stage];
    record.review = {
      stage,
      dueAt: examAdjustedDue(normalDueAt, at),
      updatedAt: at,
      lapses: (old.lapses || 0) + (correct ? 0 : 1),
    };
  }

  function updateMastery(record, correct, at = Date.now(), roundKey = null) {
    const old = record.mastery || { stars: 0, maxStars: 0, updatedAt: at, lastDelta: 0 };
    if (roundKey && old.lastRoundId === roundKey) {
      record.mastery = { ...old, lastDelta: 0 };
      return;
    }
    const stars = correct ? Math.min(3, (old.stars || 0) + 1) : Math.max(0, (old.stars || 0) - 1);
    record.mastery = {
      stars,
      maxStars: Math.max(stars, old.maxStars || 0),
      updatedAt: at,
      lastDelta: stars - (old.stars || 0),
      ...(roundKey ? { lastRoundId: roundKey } : {}),
    };
  }

  function recordAnswer(index, values, correct, at = Date.now()) {
    const q = byIndex.get(index);
    const r = state.records[index] || { attempts: 0, correct: 0, wrong: 0, everCorrect: false, firstCorrect: null };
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
    r.lastAt = new Date(at).toISOString();
    updateMastery(r, correct, at, ui.session?.roundId || null);
    updateReview(r, correct, at);
    state.records[index] = r;
    state.lastIndex = index;
    return r;
  }

  function ensureNote(index) {
    if (!state.notes[index]) state.notes[index] = { reason: "", text: "", updatedAt: null };
    return state.notes[index];
  }

  function reviewDueList(now = Date.now()) {
    const cutoff = endOfLocalDay(now);
    return questions
      .filter(q => {
        const r = state.records[q.index];
        return r?.attempts > 0 && r.review && r.review.dueAt <= cutoff;
      })
      .sort((a, b) => {
        const ra = state.records[a.index].review;
        const rb = state.records[b.index].review;
        return (ra.stage === 0 ? 0 : 1) - (rb.stage === 0 ? 0 : 1) || rb.lapses - ra.lapses || ra.dueAt - rb.dueAt;
      })
      .map(q => q.index);
  }

  function topicOf(index) {
    return questionTopics.get(index) || "intro";
  }

  function topicMetaOf(id) {
    return topicBank?.topics.find(topic => topic.id === id) || { id, label: "未分类", short: "未分类", color: "#807b72" };
  }

  function stats() {
    let answered = 0, mastered = 0, correctAttempts = 0, attempts = 0, wrongCount = 0;
    const starCounts = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const byType = { single: { answered: 0, total: 0 }, multiple: { answered: 0, total: 0 }, judge: { answered: 0, total: 0 }, fill: { answered: 0, total: 0 } };
    for (const q of questions) {
      byType[q.type].total++;
      const r = state.records[q.index];
      if (!r || !r.attempts) continue;
      answered++;
      byType[q.type].answered++;
      if (r.everCorrect) mastered++;
      starCounts[r.mastery?.stars || 0]++;
      correctAttempts += r.correct || 0;
      attempts += r.attempts || 0;
      if (r.lastCorrect === false) wrongCount++;
    }
    starCounts[0] = TOTAL - starCounts[1] - starCounts[2] - starCounts[3];
    const readiness = Math.round(((starCounts[1] + starCounts[2] * 2 + starCounts[3] * 3) / (3 * TOTAL)) * 100);
    return { answered, mastered, attempts, wrongCount, accuracy: fmtPercent(correctAttempts, attempts), byType, dueToday: reviewDueList().length, starCounts, readiness };
  }

  function prediction() {
    const perType = {};
    for (const type of Object.keys(TYPE_LABELS)) perType[type] = { sum: 0, total: 0, answered: 0, mastered: 0 };
    const perTopic = {};
    for (const topic of topicBank?.topics || []) perTopic[topic.id] = { sum: 0, total: 0, answered: 0, mastered: 0, due: 0 };
    let probabilitySum = 0;
    let coverageSum = 0;
    const todayEnd = endOfLocalDay();
    for (const q of questions) {
      const r = state.records[q.index];
      let p = TYPE_PRIOR[q.type];
      if (r?.attempts > 0) {
        coverageSum++;
        const stars = r.mastery?.stars || 0;
        if (stars >= 3) p = r.lastCorrect === false ? 0.48 : 0.97;
        else if (stars === 2) p = r.lastCorrect === false ? 0.42 : 0.87;
        else if (stars === 1) p = r.lastCorrect === false ? 0.34 : (r.firstCorrect === true ? 0.72 : 0.65);
        else p = r.everCorrect && r.lastCorrect !== false ? 0.42 : (r.attempts >= 2 ? 0.22 : 0.25);
      }
      probabilitySum += p;
      const bucket = perType[q.type];
      bucket.sum += p;
      bucket.total++;
      const topicBucket = perTopic[topicOf(q.index)];
      if (topicBucket) {
        topicBucket.sum += p;
        topicBucket.total++;
      }
      if (r?.attempts > 0) {
        bucket.answered++;
        if (topicBucket) {
          topicBucket.answered++;
          if (r.review?.dueAt <= todayEnd) topicBucket.due++;
        }
        if (r.everCorrect) {
          bucket.mastered++;
          if (topicBucket) topicBucket.mastered++;
        }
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
    const topicBreakdown = (topicBank?.topics || []).map(topic => {
      const bucket = perTopic[topic.id];
      const mastery = bucket.sum / bucket.total;
      const topicCoverage = bucket.answered / bucket.total;
      return {
        ...topic,
        ...bucket,
        rate: Math.round(mastery * 100),
        coveragePct: Math.round(topicCoverage * 100),
        weakness: Math.round((1 - mastery) * 70 + (1 - topicCoverage) * 30),
      };
    }).sort((a, b) => b.weakness - a.weakness);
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
      topics: topicBreakdown,
      weakTopics: topicBreakdown.slice(0, 2).map(topic => topic.id),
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

  function buildSprint(count) {
    const pred = prediction();
    const exam = examInfo();
    const weakSet = new Set(pred.weakTopics);
    const topicRank = new Map(pred.topics.map((topic, i) => [topic.id, i]));
    const rescue = exam && exam.daysLeft >= 0 && exam.daysLeft <= 2;
    const finalWeek = exam && exam.daysLeft >= 0 && exam.daysLeft <= 7;
    const dueQuota = Math.floor(count * (rescue ? 0.7 : finalWeek ? 0.6 : 0.5));
    const newQuota = exam?.unseen === 0 ? 0 : Math.floor(count * (rescue ? 0.2 : finalWeek ? 0.2 : 0.3));
    const reinforceQuota = count - dueQuota - newQuota;
    const indices = [];
    const reasons = {};
    const selected = new Set();
    const take = (pool, limit, reason) => {
      let added = 0;
      for (const index of pool) {
        if (added >= limit) break;
        if (selected.has(index)) continue;
        selected.add(index);
        indices.push(index);
        reasons[index] = reason;
        added++;
      }
      return added;
    };

    const due = reviewDueList().slice();
    take(due, dueQuota, "due");

    const unseen = shuffle(questions.filter(q => !(state.records[q.index]?.attempts > 0)).map(q => q.index));
    const weakUnseen = unseen.filter(index => weakSet.has(topicOf(index)));
    const otherUnseen = unseen.filter(index => !weakSet.has(topicOf(index)));
    let addedNew = take([...weakUnseen, ...otherUnseen], newQuota, "new");
    let shortage = newQuota - addedNew;

    const reinforce = questions
      .filter(q => {
        const r = state.records[q.index];
        return r?.attempts > 0 && r.everCorrect && !selected.has(q.index);
      })
      .sort((a, b) => {
        const ra = state.records[a.index].review || {};
        const rb = state.records[b.index].review || {};
        const weakDiff = (weakSet.has(topicOf(a.index)) ? 0 : 1) - (weakSet.has(topicOf(b.index)) ? 0 : 1);
        return weakDiff || (ra.stage ?? 1) - (rb.stage ?? 1) || (rb.lapses || 0) - (ra.lapses || 0) || (topicRank.get(topicOf(a.index)) ?? 9) - (topicRank.get(topicOf(b.index)) ?? 9);
      })
      .map(q => q.index);
    let addedReinforce = take(reinforce, reinforceQuota + shortage, "reinforce");
    shortage = reinforceQuota - Math.min(addedReinforce, reinforceQuota);

    if (indices.length < count) {
      const fallback = shuffle(questions.map(q => q.index)).filter(index => !selected.has(index));
      let fallbackAdded = take(fallback, count - indices.length, shortage > 0 ? "reinforce" : "new");
      if (fallbackAdded && reasons[fallback[0]] === "reinforce") {
        // Keep the three visible reasons meaningful even when the pool is tiny.
      }
    }
    const shuffled = shuffle(indices).slice(0, count);
    return { indices: shuffled, reasons };
  }

  function startSprint(count) {
    const { indices, reasons } = buildSprint(count);
    startSession("sprint", indices, 0, `智能冲刺 · ${count} 题`, { sprintReasons: reasons });
  }

  function startReviewQueue() {
    const due = reviewDueList();
    if (!due.length) {
      toast("现在没有到期的复习题，先去练几题吧");
      return;
    }
    startSession("due", due, 0, "待复习");
  }

  function indicesForScope(scope, typeFilter = null) {
    const pool = typeFilter ? questions.filter(q => q.type === typeFilter) : questions;
    if (scope === "unseen") return pool.filter(q => !(state.records[q.index]?.attempts > 0)).map(q => q.index);
    if (["zero", "one", "two", "three"].includes(scope)) {
      const target = { zero: 0, one: 1, two: 2, three: 3 }[scope];
      return pool.filter(q => (state.records[q.index]?.mastery?.stars || 0) === target).map(q => q.index);
    }
    if (scope === "under3") return pool.filter(q => (state.records[q.index]?.mastery?.stars || 0) < 3).map(q => q.index);
    if (scope === "wrong") return pool.filter(q => state.records[q.index]?.lastCorrect === false).map(q => q.index);
    return pool.map(q => q.index);
  }

  function scopeCounts(typeFilter = null) {
    return {
      unseen: indicesForScope("unseen", typeFilter).length,
      zero: indicesForScope("zero", typeFilter).length,
      one: indicesForScope("one", typeFilter).length,
      two: indicesForScope("two", typeFilter).length,
      three: indicesForScope("three", typeFilter).length,
      under3: indicesForScope("under3", typeFilter).length,
      wrong: indicesForScope("wrong", typeFilter).length,
      all: indicesForScope("all", typeFilter).length,
    };
  }

  function launchScopedSession(mode, scope, typeFilter, title, extra = null) {
    let ids = indicesForScope(scope, typeFilter);
    if (mode === "random" || extra?.typeRandom) ids = shuffle(ids);
    else ids.sort((a, b) => a - b);
    if (!ids.length) return false;
    startSession(mode, ids, 0, title, { scope, typeFilter: typeFilter || null, ...(extra || {}) });
    return true;
  }

  function randomRoundKey(typeFilter = null) {
    return typeFilter ? `type:${typeFilter}` : "global";
  }

  function resumeOrCreateRandom(typeFilter = null) {
    const key = randomRoundKey(typeFilter);
    const active = state.randomRounds?.[key];
    const base = typeFilter ? `${TYPE_LABELS[typeFilter]} · 随机` : "随机练习";
    if (active && Array.isArray(active.order) && active.order.length && active.pos < active.order.length) {
      if (!active.id) {
        active.id = `${key}:${active.roundNumber || 1}:${Date.now()}`;
        saveState();
      }
      startSession(typeFilter ? "type" : "random", active.order, active.pos || 0, active.title || base, {
        scope: active.scope,
        typeFilter,
        typeRandom: true,
        roundKey: key,
        roundId: active.id,
        roundNumber: active.roundNumber,
        advanceCounter: active.advanceCounter !== false,
      });
      return true;
    }
    const counts = scopeCounts(typeFilter);
    let completed = Math.max(0, Number(state.randomCounters?.[key]) || 0);
    if (counts.unseen > 0) {
      // First exposure round.
    } else if (completed === 0) {
      // Migrated users already completed their first pass before rounds existed.
      completed = 1;
      state.randomCounters[key] = 1;
    }
    const roundNumber = completed + 1;
    let scope;
    if (roundNumber === 1) scope = "unseen";
    else if (roundNumber === 2) scope = "all";
    else scope = counts.under3 > 0 ? "under3" : "all";
    let ids = indicesForScope(scope, typeFilter);
    if (!ids.length) {
      scope = "all";
      ids = indicesForScope(scope, typeFilter);
    }
    if (!ids.length) return false;
    const stageLabel = roundNumber === 1 ? "一刷" : roundNumber === 2 ? "二刷" : roundNumber === 3 ? "三刷" : `${roundNumber}刷`;
    const title = `${base}${stageLabel}`;
    state.randomRounds[key] = { id: `${key}:${roundNumber}:${Date.now()}`, scope, order: shuffle(ids), pos: 0, roundNumber, title, createdAt: Date.now(), advanceCounter: true };
    saveState();
    return resumeOrCreateRandom(typeFilter);
  }

  function startNewRandomRound(scope, typeFilter, title) {
    const key = randomRoundKey(typeFilter);
    const completed = Math.max(0, Number(state.randomCounters?.[key]) || 0);
    let ids = indicesForScope(scope, typeFilter);
    if (!ids.length) return false;
    const roundNumber = Math.max(completed + 1, 1);
    state.randomRounds[key] = { id: `${key}:custom:${roundNumber}:${Date.now()}`, scope, order: shuffle(ids), pos: 0, roundNumber, title, createdAt: Date.now(), advanceCounter: false };
    saveState();
    return resumeOrCreateRandom(typeFilter);
  }

  function startContinueSequence() {
    const unseen = indicesForScope("unseen");
    if (unseen.length) return startSession("sequence", unseen, 0, "顺序练习", { scope: "unseen", typeFilter: null });
    const wrong = indicesForScope("wrong");
    if (wrong.length) return startSession("sequence", wrong, 0, "错题复习", { scope: "wrong", typeFilter: null });
    const under3 = indicesForScope("under3");
    if (under3.length) return startSession("sequence", under3, 0, "满分补星", { scope: "under3", typeFilter: null });
    return startSession("sequence", questions.map(q => q.index), 0, "顺序回顾", { scope: "all", typeFilter: null });
  }

  function allocateMock(count) {
    const types = ["single", "multiple", "judge", "fill"];
    const counts = Object.fromEntries(types.map(type => [type, questions.filter(q => q.type === type).length]));
    const raw = types.map(type => ({ type, exact: (counts[type] / TOTAL) * count }));
    const allocation = Object.fromEntries(raw.map(item => [item.type, Math.floor(item.exact)]));
    let remaining = count - Object.values(allocation).reduce((a, b) => a + b, 0);
    for (const item of [...raw].sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)))) {
      if (remaining <= 0) break;
      allocation[item.type]++;
      remaining--;
    }
    return allocation;
  }

  function mockQuestionsFor(count) {
    const allocation = allocateMock(count);
    const chosen = [];
    for (const [type, quota] of Object.entries(allocation)) {
      const pool = questions.filter(q => q.type === type).map(q => q.index);
      const unseen = shuffle(pool.filter(index => !(state.records[index]?.attempts > 0)));
      const seen = shuffle(pool.filter(index => state.records[index]?.attempts > 0));
      chosen.push(...[...unseen, ...seen].slice(0, quota));
    }
    return shuffle(chosen);
  }

  function mockRemainingMs(mock = state.activeMock, now = Date.now()) {
    return mock ? Math.max(0, mock.deadlineAt - now) : 0;
  }

  function startMock(count, minutes = null) {
    const preset = MOCK_PRESETS.find(item => item.count === count) || MOCK_PRESETS[0];
    const durationMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : preset.minutes;
    const now = Date.now();
    if (ui.view === "home") ui.homeScrollY = window.scrollY;
    state.activeMock = {
      id: `mock-${now}`,
      preset: preset.count,
      durationSec: durationMinutes * 60,
      startedAt: now,
      deadlineAt: now + durationMinutes * 60 * 1000,
      questionIds: mockQuestionsFor(preset.count),
      answers: {},
      index: 0,
    };
    saveState();
    ui.view = "mock";
    ui.session = null;
    ui.sheetOpen = false;
    ui.predictionOpen = false;
    ui.mockSetupOpen = false;
    ui.mockSheetOpen = false;
    ui.reasonFilterOpen = false;
    ui.examSetupOpen = false;
    ui.noteModeOpen = false;
    ui.feedbackOpen = false;
    ui.scopeOpen = false;
    stopMockTimer();
    window.scrollTo(0, 0);
    render();
  }

  function resumeMock() {
    if (!state.activeMock) {
      toast("没有进行中的模考");
      return;
    }
    if (ui.view === "home") ui.homeScrollY = window.scrollY;
    ui.view = "mock";
    ui.session = null;
    ui.predictionOpen = false;
    ui.mockSetupOpen = false;
    ui.mockSheetOpen = false;
    ui.reasonFilterOpen = false;
    ui.examSetupOpen = false;
    ui.noteModeOpen = false;
    ui.feedbackOpen = false;
    ui.scopeOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function mockCurrentQuestion() {
    return state.activeMock ? byIndex.get(state.activeMock.questionIds[state.activeMock.index]) : null;
  }

  function mockValuesFor(index) {
    return state.activeMock?.answers[index] ? [...state.activeMock.answers[index]] : [];
  }

  function mockIsAnswered(q, values) {
    return q.type === "fill" ? values.length === q.blanks && values.every(v => String(v || "").trim()) : values.length > 0;
  }

  function chooseMockOption(id) {
    const mock = state.activeMock;
    const q = mockCurrentQuestion();
    if (!mock || !q) return;
    const current = mockValuesFor(q.index);
    if (q.type === "multiple") {
      mock.answers[q.index] = current.includes(id) ? current.filter(x => x !== id) : [...current, id].sort();
    } else {
      mock.answers[q.index] = [id];
    }
    saveState();
    render();
  }

  function mockMove(delta) {
    const mock = state.activeMock;
    if (!mock) return;
    const next = mock.index + delta;
    if (next < 0) return;
    if (next >= mock.questionIds.length) {
      requestSubmitMock();
      return;
    }
    mock.index = next;
    ui.mockSheetOpen = false;
    saveState();
    window.scrollTo(0, 0);
    render();
  }

  function mockJump(pos) {
    const mock = state.activeMock;
    if (!mock || pos < 0 || pos >= mock.questionIds.length) return;
    mock.index = pos;
    ui.mockSheetOpen = false;
    saveState();
    window.scrollTo(0, 0);
    render();
  }

  function requestSubmitMock() {
    const mock = state.activeMock;
    if (!mock) return;
    const unanswered = mock.questionIds.filter(index => {
      const q = byIndex.get(index);
      return !mockIsAnswered(q, mockValuesFor(index));
    }).length;
    if (unanswered > 0 && !window.confirm(`还有 ${unanswered} 题未作答，确定现在交卷吗？未答题会按错题处理。`)) return;
    finalizeMock(false);
  }

  function isFillAnswerCorrect(q, values, ans) {
    const mine = values.map(normalizedFill);
    const expected = ans.answer.map(normalizedFill);
    return ans.orderSwapAllowed
      ? JSON.stringify([...mine].sort()) === JSON.stringify([...expected].sort())
      : mine.every((v, i) => v === expected[i]);
  }

  function reportScore(report) {
    const correct = report.items.filter(item => item.finalCorrect).length;
    return Math.round((correct / report.items.length) * 100);
  }

  function updateMockHistory(report) {
    const summary = {
      id: report.id,
      date: report.submittedAt,
      preset: report.items.length,
      score: reportScore(report),
      timeUsedSec: report.timeUsedSec,
      autoSubmitted: report.autoSubmitted,
      finalized: report.finalized,
      correct: report.items.filter(item => item.finalCorrect).length,
    };
    state.mockHistory = [summary, ...state.mockHistory.filter(item => item.id !== report.id)].slice(0, 10);
  }

  function finalizeMock(autoSubmitted) {
    const mock = state.activeMock;
    if (!mock) return;
    stopMockTimer();
    const now = Date.now();
    const items = [];
    for (const index of mock.questionIds) {
      const q = byIndex.get(index);
      const ans = officialFor(index);
      const values = mockValuesFor(index);
      const answered = mockIsAnswered(q, values);
      let correct = false;
      let pending = false;
      if (answered) {
        if (q.type === "fill") {
          correct = isFillAnswerCorrect(q, values, ans);
          pending = !correct;
        } else {
          const mine = q.type === "multiple" ? [...values].sort().join("") : values[0];
          const expected = q.type === "multiple" ? [...ans.answer].sort().join("") : ans.answer[0];
          correct = mine === expected;
        }
      }
      recordAnswer(index, answered ? values : [], correct, now);
      items.push({ index, userAnswer: values, answered, pending, finalCorrect: correct, autoCorrect: correct });
    }
    const report = {
      id: mock.id,
      startedAt: mock.startedAt,
      submittedAt: now,
      deadlineAt: mock.deadlineAt,
      durationSec: mock.durationSec,
      timeUsedSec: Math.min(mock.durationSec, Math.max(0, Math.round((now - mock.startedAt) / 1000))),
      autoSubmitted: !!autoSubmitted,
      items,
      finalized: !items.some(item => item.pending),
    };
    state.activeMock = null;
    state.lastMockReport = report;
    updateMockHistory(report);
    saveState();
    ui.view = "mock-report";
    ui.mockSheetOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function resolveMockFill(index, isCorrect) {
    const report = state.lastMockReport;
    const item = report?.items.find(entry => entry.index === index && entry.pending);
    if (!item) return;
    if (isCorrect && !item.finalCorrect) {
      const r = state.records[index];
      if (r) {
        r.correct = (r.correct || 0) + 1;
        r.wrong = Math.max(0, (r.wrong || 0) - 1);
        r.everCorrect = true;
        r.lastCorrect = true;
        updateMastery(r, true, Date.now());
        updateReview(r, true, Date.now());
      }
      item.finalCorrect = true;
    }
    item.pending = false;
    item.resolvedBy = "self";
    report.finalized = !report.items.some(entry => entry.pending);
    updateMockHistory(report);
    saveState();
    render();
  }

  function stopMockTimer() {
    if (mockTimerHandle) {
      clearInterval(mockTimerHandle);
      mockTimerHandle = null;
    }
  }

  function tickMockTimer() {
    if (ui.view !== "mock" || !state.activeMock) return;
    const remaining = mockRemainingMs();
    const el = document.getElementById("mockTimer");
    if (el) {
      el.textContent = formatClock(Math.ceil(remaining / 1000));
      el.classList.toggle("urgent", remaining <= 5 * 60 * 1000);
    }
    if (remaining <= 0) finalizeMock(true);
  }

  function afterMockRender() {
    stopMockTimer();
    if (ui.view !== "mock" || !state.activeMock) return;
    if (state.activeMock.index >= state.activeMock.questionIds.length) state.activeMock.index = 0;
    tickMockTimer();
    mockTimerHandle = setInterval(tickMockTimer, 250);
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

  function visibleChoiceAnswer(q, values, s) {
    if (q.type === "judge") return values[0] === "T" ? "正确" : "错误";
    const order = s?.optionOrders?.[q.index] || q.options.map(option => option.id);
    return [...values]
      .map(id => {
        const pos = order.indexOf(id);
        return pos >= 0 ? String.fromCharCode(65 + pos) : "";
      })
      .filter(Boolean)
      .sort()
      .join("");
  }

  function displayUserAnswer(q, values) {
    if (!values || !values.length) return "未作答";
    if (q.type === "judge") return values[0] === "T" ? "正确" : "错误";
    if (q.type === "fill") return values.join(" / ");
    return [...values].sort().join("");
  }

  function officialAnswerHtml(q, ans, compact = false, s = null) {
    if (q.type !== "fill") {
      const shown = ["single", "multiple"].includes(q.type) && s ? visibleChoiceAnswer(q, ans.answer, s) : displayAnswer(q, ans);
      return `<span class="official-label">官方答案</span><b>${escapeHtml(shown)}</b>`;
    }
    const chips = ans.answer.map((text, i) => `<span class="blank-chip">[${i + 1}] ${escapeHtml(text)}</span>`).join("");
    const note = ans.orderSwapAllowed ? `<div class="fill-note">官方说明：各空答案顺序可互换</div>` : "";
    return `${compact ? "" : '<span class="official-label">官方答案</span>'}${chips}${note}`;
  }

  function emptyAttempt() {
    return { selected: [], fillValues: [], result: null, correct: null, saved: false };
  }

  function startSession(mode, indices, pos = 0, title = "", extra = null) {
    if (!indices || !indices.length) {
      toast("这里暂时还没有题目");
      return;
    }
    if (ui.view === "home") ui.homeScrollY = window.scrollY;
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
      ...(extra || {}),
      optionOrders: {},
      fillValues: q.type === "fill" ? Array(q.blanks).fill("") : [],
    };
    ui.view = "practice";
    ui.sheetOpen = false;
    ui.predictionOpen = false;
    ui.fontOpen = false;
    ui.sprintSetupOpen = false;
    ui.mockSetupOpen = false;
    ui.mockSheetOpen = false;
    stopMockTimer();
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
      sprint: "智能冲刺",
      due: "待复习",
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
      if (s.roundKey) {
        if (s.advanceCounter !== false) {
          state.randomCounters[s.roundKey] = Math.max(Number(state.randomCounters[s.roundKey]) || 0, s.roundNumber || 0);
        }
        delete state.randomRounds[s.roundKey];
        saveState();
      }
      toast(s.roundKey ? `随机第 ${s.roundNumber} 轮完成，进度已保存` : s.mode === "wrong" ? "错题复习完成，答对的题已自动移出" : "这一轮完成啦");
      goHome();
      return;
    }
    s.pos = next;
    if (s.roundKey && state.randomRounds[s.roundKey]) {
      state.randomRounds[s.roundKey].pos = next;
    }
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
    if (s.roundKey && state.randomRounds[s.roundKey]) {
      state.randomRounds[s.roundKey].pos = pos;
    }
    resetAttemptForCurrent();
    s.scrollToTop = true;
    ui.sheetOpen = false;
    window.scrollTo(0, 0);
    render();
  }

  function goHome() {
    stopMockTimer();
    ui.view = "home";
    ui.session = null;
    ui.sheetOpen = false;
    ui.fontOpen = false;
    ui.predictionOpen = false;
    ui.sprintSetupOpen = false;
    ui.mockSetupOpen = false;
    ui.mockSheetOpen = false;
    const restoreY = ui.homeScrollY || 0;
    render();
    requestAnimationFrame(() => window.scrollTo(0, restoreY));
  }

  function render() {
    if (!bank) return;
    if (ui.view !== "mock") stopMockTimer();
    if (ui.view === "practice" && ui.session) {
      const previousScroll = document.querySelector(".practice-content")?.scrollTop || 0;
      app.innerHTML = renderPractice();
      afterPracticeRender(previousScroll);
    } else if (ui.view === "mock" && state.activeMock) {
      app.innerHTML = renderMock();
      afterMockRender();
    } else if (ui.view === "mock-report" && state.lastMockReport) {
      app.innerHTML = renderMockReport();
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
    const exam = examInfo();
    const next = nextUnanswered(1);
    const pct = st.readiness;
    const star1 = st.starCounts[1], star2 = st.starCounts[2], star3 = st.starCounts[3];
    const onePass = star1 + star2 + star3;
    const twoPass = star2 + star3;
    const favoriteCount = favoriteIndices().length;
    const activeMock = state.activeMock;
    const mockRemaining = activeMock ? mockRemainingMs(activeMock) : 0;
    const activeRandomRound = state.randomRounds?.global;
    const randomSubtitle = activeRandomRound
      ? `继续第${activeRandomRound.roundNumber}轮 · ${activeRandomRound.pos + 1}/${activeRandomRound.order.length}`
      : st.answered < TOTAL
        ? `${TOTAL - st.answered} 题未练`
        : (Number(state.randomCounters?.global) || 0) >= 3 ? "随机持续补星" : (Number(state.randomCounters?.global) || 0) >= 2 ? "随机三刷" : "随机二刷";
    const typeInfo = [
      ["single", "单项选择题", "single", "选择"],
      ["multiple", "多项选择题", "multiple", "多选"],
      ["judge", "判断题", "judge", "判断"],
      ["fill", "填空题", "fill", "填空"],
    ];
    const unseenCount = TOTAL - st.answered;
    const continueTitle = !st.answered
      ? "开始顺序练习"
      : unseenCount > 0
        ? `继续刷题 · 下一题 #${next.index}`
        : st.wrongCount > 0
          ? "继续刷题 · 只做错题"
          : star3 < TOTAL
            ? "继续补星 · 未满三星"
            : "顺序回顾 · 保持题感";
    const continueSub = !st.answered
      ? "共 571 题 · 官方答案 · 离线可用"
      : unseenCount > 0
        ? `已练 ${st.answered} 题 · 还剩 ${unseenCount} 题未练`
        : st.wrongCount > 0
          ? `571 题均已练过 · 当前 ${st.wrongCount} 道错题待订正`
          : star3 < TOTAL
            ? `三星 ${star3}/571 · 还有 ${TOTAL - star3} 题待补星`
            : "571 题全部三星稳固 · 可做随机保持或全真模考";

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
                  <div class="ring-value">${star3}<small>/${TOTAL}</small></div>
                  <div class="ring-label">三星稳固</div>
                </div>
              </div>
              <div class="hero-stats">
                <div class="hero-stat-main"><strong>${st.readiness}%</strong><span>满分就绪度</span></div>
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

            <section class="mastery-card">
              <div class="mastery-head"><strong>满分进度</strong><span>答对升一星 · 答错掉一星</span></div>
              <div class="mastery-steps">
                <div><i>★</i><b>${onePass}<small>/${TOTAL}</small></b><span>一刷通关</span></div>
                <div><i>★★</i><b>${twoPass}<small>/${TOTAL}</small></b><span>达到二星</span></div>
                <div><i>★★★</i><b>${star3}<small>/${TOTAL}</small></b><span>三星稳固</span></div>
              </div>
              <div class="star-pool-row"><span>${ICON.shuffle}按星随机</span><div>${[0, 1, 2, 3].map(stars => `<button data-action="start-star-random" data-stars="${stars}"><b>${stars}星</b><small>${st.starCounts[stars]}题</small></button>`).join("")}</div></div>
            </section>

            ${exam ? `<section class="exam-plan-card ${exam.phase}">
              <div class="exam-count"><span>${exam.daysLeft < 0 ? "已超过考试日" : "距离考试"}</span><strong>${exam.daysLeft < 0 ? `-${Math.abs(exam.daysLeft)}` : exam.daysLeft}<small>天</small></strong><em>${escapeHtml(exam.dateLabel)}</em></div>
              <div class="exam-plan-copy"><span>${exam.phaseLabel}</span><p>${escapeHtml(exam.advice)}</p></div>
              <button class="exam-edit" data-action="open-exam-setup" aria-label="修改考试日期">${ICON.note}<span>改日期</span></button>
            </section>` : `<button class="exam-plan-card unset" data-action="open-exam-setup">
              <span class="exam-setup-icon">${ICON.clock}</span><span><strong>设置考试日期</strong><small>按剩余天数安排新题、复习和最后冲刺，避免太早刷完又遗忘</small></span>${ICON.chevronRight}
            </button>`}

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

            <div class="section-head"><h2>冲刺工具</h2><span>记忆 · 强化 · 实战</span></div>
            <div class="sprint-tools">
              <button class="sprint-tool due" data-action="review-queue">
                <span class="sprint-tool-icon">${ICON.clock}</span>
                <strong>待复习</strong>
                <small>${st.dueToday ? `${st.dueToday} 题今日到期` : "暂无到期"}</small>
              </button>
              <button class="sprint-tool sprint" data-action="open-sprint-setup">
                <span class="sprint-tool-icon">${ICON.target}</span>
                <strong>智能冲刺</strong>
                <small>到期 + 新题 + 巩固</small>
              </button>
              <button class="sprint-tool mock ${activeMock ? "is-active" : ""}" data-action="${activeMock ? "resume-mock" : "open-mock-setup"}">
                <span class="sprint-tool-icon">${ICON.timer}</span>
                <strong>${activeMock ? "继续模考" : "限时模考"}</strong>
                <small>${activeMock ? `${mockRemaining > 0 ? `剩 ${formatClock(Math.ceil(mockRemaining / 1000))}` : "已超时待结算"}` : "全真 100 题"}</small>
              </button>
            </div>

            <div class="section-head"><h2>换个刷法</h2><span>进度只保存在这台手机</span></div>
            <div class="quick-grid">
              <button class="quick-btn" data-nav="random"><span class="quick-icon gold">${ICON.shuffle}</span><strong>随机练习</strong><small>${randomSubtitle}</small></button>
              <button class="quick-btn" data-nav="review"><span class="quick-icon wine">${ICON.eye}</span><strong>背题速览</strong><small>直接看答案</small></button>
              <button class="quick-btn" data-nav="wrong"><span class="quick-icon green">${ICON.wrong}</span><strong>错题本</strong><small>${st.wrongCount ? `${st.wrongCount} 题待消化` : "还没错题"}</small></button>
              <button class="quick-btn" data-nav="favorite"><span class="quick-icon blue">${ICON.star}</span><strong>收藏夹</strong><small>${favoriteCount ? `${favoriteCount} 题常回看` : "点亮星标"}</small></button>
            </div>

            <div class="section-head"><h2>题型专项</h2><span>点击某一题型集中练</span></div>
            <div class="type-grid">
              ${typeInfo.map(([type, label, cls, short]) => {
                const item = st.byType[type];
                const p = Math.round((item.answered / item.total) * 100);
                return `<div class="type-card ${cls}">
                  <div class="type-top"><span class="type-dot ${cls}"></span><h3>${label}</h3><span class="type-total">${item.total}题</span></div>
                  <div class="type-bar"><i style="width:${p}%"></i></div>
                  <div class="type-foot"><span>${short}专项</span><span><b>${item.answered}</b> / ${item.total} 已练</span></div>
                  <div class="type-actions">
                    <button data-start-type="${type}" aria-label="${label}顺序刷题">顺序刷</button>
                    <button class="random" data-start-type-random="${type}" aria-label="${label}随机刷题">${ICON.shuffle}随机刷</button>
                  </div>
                </div>`;
              }).join("")}
            </div>

            <div class="pref-card">
              <div class="pref-title"><span class="pref-icon">Aa</span><div><strong>刷题字体</strong><small>当前：${FONT_LABELS[state.fontSize]} · 实时生效</small></div></div>
              <div class="font-segment" role="group" aria-label="刷题字体大小">${FONT_OPTIONS.map(([value, label]) => `<button class="${state.fontSize === value ? "active" : ""}" data-set-font="${value}" aria-pressed="${state.fontSize === value}">${label}</button>`).join("")}</div>
            </div>
            <div class="pref-card feedback-pref">
              <div class="pref-title"><span class="pref-icon feedback">${ICON.sound}</span><div><strong>答题反馈</strong><small>振动与音效可分别开关</small></div></div>
              <div class="feedback-switches">
                <button class="${state.feedback.haptics ? "active" : ""}" data-action="toggle-haptics" aria-pressed="${state.feedback.haptics}">${ICON.vibrate}<span>振动</span><b>${state.feedback.haptics ? "开" : "关"}</b></button>
                <button class="${state.feedback.sounds ? "active" : ""}" data-action="toggle-sounds" aria-pressed="${state.feedback.sounds}">${ICON.sound}<span>音效</span><b>${state.feedback.sounds ? "开" : "关"}</b></button>
              </div>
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
        ${ui.sprintSetupOpen ? renderSprintSetup() : ""}
        ${ui.mockSetupOpen ? renderMockSetup() : ""}
        ${ui.examSetupOpen ? renderExamSetupSheet() : ""}
      </div>`;
  }

  function renderSprintSetup() {
    const exam = examInfo();
    const rescue = exam && exam.daysLeft >= 0 && exam.daysLeft <= 2;
    const finalWeek = exam && exam.daysLeft >= 0 && exam.daysLeft <= 7;
    const composition = rescue ? "70% 到期/错题复习、20% 薄弱章节新题、10% 巩固" : finalWeek ? "60% 到期复习、20% 薄弱新题、20% 巩固" : "50% 到期复习、30% 薄弱章节新题、20% 巩固";
    return `<div class="sheet-overlay" data-action="overlay-close">
      <section class="sheet setup-sheet" role="dialog" aria-modal="true" aria-label="智能冲刺设置">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>智能冲刺</h2><button class="sheet-close" data-action="close-sprint-setup" aria-label="关闭智能冲刺设置">×</button></div>
        <p class="setup-lead">系统只做一件事：把最容易提分的题排到你面前。${rescue ? "<b>考前极限抢救模式：</b>" : finalWeek ? "<b>考前一周模式：</b>" : ""}每次约 <b>${composition}</b>。</p>
        <div class="sprint-options">
          ${[[10, "快速热身", "约 5–8 分钟"], [20, "标准冲刺", "约 10–15 分钟"], [30, "加量训练", "约 15–25 分钟"]].map(([count, label, time]) => `<button data-start-sprint="${count}"><span><b>${count}</b><small>题</small></span><div><strong>${label}</strong><small>${time}</small></div>${ICON.chevronRight}</button>`).join("")}
        </div>
        <div class="setup-note"><span>${ICON.target}</span><p>到期题按“刚答错、反复错、逾期久”优先；新题来自当前最薄弱的两个章节；题量不足时自动从其他题补齐。</p></div>
      </section>
    </div>`;
  }

  function renderMockSetup() {
    const history = state.mockHistory || [];
    const allocation = allocateMock(100);
    const quickPresets = MOCK_PRESETS.filter(preset => preset.count < 100);
    return `<div class="sheet-overlay" data-action="overlay-close">
      <section class="sheet setup-sheet" role="dialog" aria-modal="true" aria-label="限时模考设置">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>模考中心</h2><button class="sheet-close" data-action="close-mock-setup" aria-label="关闭模考设置">×</button></div>
        <p class="setup-lead">期末考试是 <b>100 题、60 分钟</b>，全真模考按这个实考节奏配置。按题库真实题型比例抽题，优先未练题；考试中不显示答案，交卷后统一复盘。</p>
        <div class="full-mock-card">
          <div class="full-mock-top"><span class="full-mock-tag">全真模考</span><span>期末实考：100题 · 60分钟</span></div>
          <div class="full-mock-main"><strong>100<small>题</small></strong><div><b>期末全套模拟</b><small>单选 ${allocation.single} · 多选 ${allocation.multiple} · 判断 ${allocation.judge} · 填空 ${allocation.fill}</small></div></div>
          <div class="exam-pace"><span>${ICON.timer}<b>60 分钟</b>倒计时</span><i></i><span>平均每题 <b>36 秒</b></span><i></i><span>到点自动交卷</span></div>
          <div class="mock-time-hint">严格按实考节奏：60 分钟结束后自动交卷；未作答题按错题处理，并进入记忆复习。</div>
          <button class="btn full-mock-start" data-start-mock="100">开始全真模考 · 100题 / 60分钟 ${ICON.arrowRight}</button>
        </div>
        <div class="quick-mock-head"><strong>碎片时间热身</strong><span>不计作全真模考配置</span></div>
        <div class="quick-mock-grid">
          ${quickPresets.map(preset => `<button data-start-mock="${preset.count}"><span><b>${preset.count}</b><small>题</small></span><div><strong>${preset.label}</strong><small>${preset.minutes} 分钟 · 按实考配速缩小</small></div>${ICON.chevronRight}</button>`).join("")}
        </div>
        ${history.length ? `<div class="mock-mini-history"><div><strong>最近模考</strong><span>保留最近 ${history.length} 次</span></div><div class="mock-history-row">${history.slice(0, 3).map(item => `<span><b>${item.score}</b><small>${item.preset}题 · ${new Date(item.date).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })}</small></span>`).join("")}</div></div>` : ""}
        <div class="setup-note"><span>${ICON.timer}</span><p>计时在后台继续。中途退出会保留试卷和截止时间；到点自动交卷，未作答题按错题处理。全真模考建议在安静环境一次完成。</p></div>
      </section>
    </div>`;
  }

  function renderExamSetupSheet() {
    const today = dateKeyOf(new Date());
    return `<div class="sheet-overlay" data-action="overlay-close">
      <section class="sheet exam-setup-sheet" role="dialog" aria-modal="true" aria-label="设置考试日期">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>${state.examDate ? "调整备考节奏" : "你还有多久考试？"}</h2><button class="sheet-close" data-action="close-exam-setup" aria-label="稍后设置">×</button></div>
        <p class="setup-lead">日期只保存在这台设备，用来计算倒计时、每日新题建议和考前回忆时间，不会上传。</p>
        <label class="exam-date-field"><span>期末考试日期</span><input id="examDateInput" type="date" min="${today}" value="${state.examDate || ""}"></label>
        <div class="exam-date-preview" id="examDatePreview">${state.examDate ? `已设置：${parseDateKey(state.examDate)?.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "short" })}` : "选择今天或之后的日期"}</div>
        <div class="exam-plan-rules">
          <div><b>常规阶段</b><span>按剩余未练题量均摊每日新题，不再盲目抢跑。</span></div>
          <div><b>考前 7 天</b><span>新题收尾，把时间让给待复习、错题和全真模考。</span></div>
          <div><b>考前 2 天 19:00</b><span>把尚未安排到考前复习的题，集中安排一次记忆回收。</span></div>
        </div>
        <button class="btn btn-primary" data-action="save-exam-date">保存考试日期 ${ICON.check}</button>
        ${state.examDate ? `<button class="btn exam-clear-btn" data-action="clear-exam-date">清除考试日期</button>` : ""}
        <button class="exam-later-btn" data-action="close-exam-setup">先不设置，继续自由刷题</button>
      </section>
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
          <div class="pred-section-title"><h3>章节掌握度</h3><span>按薄弱程度排序</span></div>
          <div class="pred-breakdown topic-breakdown">
            ${pred.topics.map((topic, i) => `<div class="topic-row" style="--topic-color:${topic.color}">
              <div class="topic-row-head"><span><b>${topic.label}</b>${i === 0 ? '<em class="weak-tag">优先补强</em>' : ""}</span><strong>${topic.rate}%</strong></div>
              <div class="pred-row-bar"><i style="width:${topic.rate}%;background:${topic.color}"></i></div>
              <div class="pred-row-foot"><span>已练 ${topic.answered}/${topic.total} · 覆盖 ${topic.coveragePct}%</span><span>${topic.due ? `${topic.due} 题待复习` : "暂无到期"}</span></div>
            </div>`).join("")}
          </div>
          <div class="pred-tip">
            <div><span>优先补强</span><strong>${weak.label}</strong></div>
            <p>${weakLeft > 0 ? `还有 ${weakLeft} 题没练，先把覆盖补起来。` : "已经全部练过，建议回看易错点。"}章节优先：<b>${pred.topics[0]?.label || "导论"}</b>。</p>
            <button class="btn btn-sm btn-gold" data-start-type="${weak.type}">去练${weak.label} ${ICON.arrowRight}</button>
          </div>
          <div class="pred-method"><strong>这个分数怎么来的？</strong><p>首次就答对按约 90% 掌握度估算；做错后订正掌握按 68%–78%；只答错按 18%–22%；未练题按各题型随机基线计入。章节薄弱度 = 正确率缺口 × 70% + 覆盖缺口 × 30%，只用于安排复习优先级。</p><small>这是根据本机刷题表现生成的参考估算，不是官方模考，也不保证最终考试成绩。</small></div>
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

  function orderedOptions(q, s) {
    const original = q.options.map(option => ({ ...option }));
    if (ui.view !== "practice" || ui.session !== s || s.review) return original;
    if (!s.optionOrders) s.optionOrders = {};
    if (!s.optionOrders[q.index]) {
      let ids = original.map(option => option.id);
      const repeated = state.records[q.index]?.attempts > 0;
      if (repeated && ids.length > 1) ids = shuffle(ids);
      s.optionOrders[q.index] = ids;
    }
    const map = new Map(original.map(option => [option.id, option]));
    return s.optionOrders[q.index].map(id => map.get(id)).filter(Boolean);
  }

  function renderOptions(q, ans, s) {
    const options = orderedOptions(q, s);
    if (q.type === "judge") {
      return `<div class="judge-list">${options.map(o => {
        const cls = optionClass(q, ans, s, o.id);
        const symbol = o.id === "T" ? "✓" : "×";
        return `<button class="option judge-option ${cls}" data-option="${o.id}" ${s.result || s.review ? "disabled" : ""}>
          <span class="judge-symbol">${symbol}</span><span class="option-text">${escapeHtml(o.text)}</span>
        </button>`;
      }).join("")}</div>`;
    }
    return `<div class="option-list" role="${q.type === "multiple" ? "group" : "radiogroup"}" aria-label="选项">${options.map((o, position) => {
      const cls = optionClass(q, ans, s, o.id);
      const locked = s.result || s.review;
      const mark = cls.includes("correct") ? "✓" : cls.includes("wrong") ? "×" : "";
      return `<button class="option ${cls}" data-option="${o.id}" aria-pressed="${s.selected.includes(o.id)}" ${locked ? "disabled" : ""}>
        <span class="option-letter">${String.fromCharCode(65 + position)}</span><span class="option-text">${escapeHtml(o.text)}</span>${mark ? `<span class="option-mark">${mark}</span>` : ""}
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
    const userText = q.type === "fill" ? displayUserAnswer(q, s.fillValues) : visibleChoiceAnswer(q, s.selected, s);
    const review = state.records[q.index]?.review;
    const reviewNext = review
      ? `<div class="review-next">${ICON.clock}<span>记忆安排：<b>${REVIEW_LABELS[review.stage]}</b> · ${review.stage === 0 ? "约 10 分钟后" : formatSpan(review.dueAt - Date.now())}再复习</span></div>`
      : "";
    const masteryRecord = state.records[q.index]?.mastery;
    const masteryStars = masteryRecord?.stars || 0;
    const masteryDelta = masteryRecord?.lastDelta || 0;
    const masteryText = ["仍需打牢", "一星 · 一刷会做", "二星 · 二刷能对", "三星 · 满分稳固"][masteryStars];
    const masteryChange = masteryDelta > 0 ? `升星 +${masteryDelta}` : masteryDelta < 0 ? `掉星 ${masteryDelta}` : masteryStars === 3 ? "保持三星" : "星级不变";
    const masteryHtml = masteryRecord && !pending ? `<div class="mastery-feedback"><span class="mastery-stars">${"★".repeat(masteryStars)}${"☆".repeat(3 - masteryStars)}</span><b>${masteryText}</b><em class="${masteryDelta > 0 ? "up" : masteryDelta < 0 ? "down" : ""}">${masteryChange}</em></div>` : "";
    const note = state.notes[q.index] || { reason: "", text: "" };
    const noteEditor = state.errorMode && (!correct || pending) ? `<div class="note-editor">
      <div class="note-title">${ICON.note}<strong>错因与笔记</strong><small>可选 · 下次复盘时重点看</small></div>
      <div class="reason-chips">${REASONS.map(reason => `<button class="${note.reason === reason ? "active" : ""}" data-action="set-reason" data-reason="${reason}" aria-pressed="${note.reason === reason}">${reason}</button>`).join("")}</div>
      <textarea class="note-input" data-note-index="${q.index}" maxlength="200" rows="2" placeholder="写一句提醒自己：为什么错、下次注意什么…">${escapeHtml(note.text || "")}</textarea>
    </div>` : "";
    return `<section class="feedback ${pending ? "pending" : correct ? "correct" : "wrong"}" aria-live="polite">
      <div class="feedback-head"><span class="feedback-symbol">${symbol}</span><div><div class="feedback-title">${title}</div><p class="feedback-sub">${sub}</p></div></div>
      <div class="official-answer">${officialAnswerHtml(q, ans, false, s)}</div>
      ${masteryHtml}
      ${pending ? `<div class="self-check"><button class="btn btn-sm btn-soft-green" data-action="self-right">我写对了，算正确</button><button class="btn btn-sm btn-soft-red" data-action="self-wrong">记入错题</button></div>` : `<div class="answer-compare"><span>你的答案：<b>${escapeHtml(userText)}</b></span><span>官方答案：<b>${escapeHtml(["single", "multiple"].includes(q.type) ? visibleChoiceAnswer(q, ans.answer, s) : displayAnswer(q, ans))}</b></span></div>`}
      ${reviewNext}
      ${noteEditor}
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

  function renderReasonFilterSheet() {
    const wrong = wrongIndices();
    const counts = { all: wrong.length, none: 0 };
    for (const reason of REASONS) counts[reason] = 0;
    for (const index of wrong) {
      const reason = state.notes[index]?.reason;
      if (REASONS.includes(reason)) counts[reason]++;
      else counts.none++;
    }
    const rows = [["all", "全部错因"], ["none", "未标记错因"], ...REASONS.map(reason => [reason, reason])];
    return `<div class="sheet-overlay" data-action="overlay-close">
      <section class="sheet reason-filter-sheet" role="dialog" aria-modal="true" aria-label="按错因筛选错题">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>错题本 · 按错因筛选</h2><button class="sheet-close" data-action="close-reason-filter" aria-label="关闭错因筛选">×</button></div>
        <p class="filter-lead">错因来自你在答题后留下的个人复盘标签；筛选只改变本轮错题顺序范围，不移除任何错题。</p>
        <div class="reason-filter-list">
          ${rows.map(([value, label]) => `<button class="${ui.wrongFilter === value ? "active" : ""}" data-action="set-wrong-filter" data-reason="${value}" ${counts[value] === 0 && ui.wrongFilter !== value ? "disabled" : ""}><span>${label}</span><b>${counts[value]} 题</b>${ui.wrongFilter === value ? `<em>当前</em>` : ""}</button>`).join("")}
        </div>
      </section>
    </div>`;
  }

  function renderPracticeScopeSheet(s) {
    const counts = scopeCounts(s.typeFilter);
    const typeName = s.typeFilter ? TYPE_LABELS[s.typeFilter] : "";
    const rows = [
      ["unseen", "跳过已练", "只出现尚未作答过的新题，已经做过的题自动跳过。"],
      ["zero", "0星题", "未做、答错或掉到0星的题，适合重新打基础。"],
      ["one", "1星题", "一刷会做但还不稳的题，适合二刷升星。"],
      ["two", "2星题", "二刷能对的题，再答对一次即可升到三星。"],
      ["three", "3星题", "已经三星稳固的题，可用于满分保持训练。"],
      ["under3", "未满三星", "只抽当前还不到三星的题；已经稳固的题暂时不重复。"],
      ["wrong", "只做错题", "跳过目前答对的题，只出现最近一次仍答错的题。"],
      ["all", "全部题目", "包含已做过的题，可随时重新练。"],
    ];
    return `<div class="sheet-overlay practice-scope-overlay" data-action="overlay-close">
      <section class="sheet practice-scope-sheet" role="dialog" aria-modal="true" aria-label="选择刷题范围">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>刷题范围${typeName ? ` · ${typeName}` : ""}</h2><button class="sheet-close" data-action="close-practice-scope" aria-label="关闭刷题范围">×</button></div>
        <p class="filter-lead">切换后会在当前刷题页按新范围重新开始本轮，不会清除任何记录。${s.mode === "random" || s.typeRandom ? "随机练习会重新打乱顺序。" : ""}</p>
        <div class="scope-options">
          ${rows.map(([scope, label, desc]) => `<button class="${s.scope === scope ? "active" : ""}" data-action="set-practice-scope" data-scope="${scope}" ${counts[scope] === 0 && s.scope !== scope ? "disabled" : ""}><span><strong>${label}</strong><small>${desc}</small></span><b>${counts[scope]}<small>题</small></b>${s.scope === scope ? "<em>当前</em>" : ""}</button>`).join("")}
        </div>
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

  function renderNoteModeSheet() {
    const noteCount = Object.keys(state.notes).length;
    return `<div class="sheet-overlay note-mode-overlay" data-action="overlay-close">
      <section class="sheet note-mode-sheet" role="dialog" aria-modal="true" aria-label="错因笔记模式">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>错因笔记模式</h2><button class="sheet-close" data-action="close-note-mode" aria-label="关闭错因笔记设置">×</button></div>
        <div class="note-mode-status ${state.errorMode ? "on" : "off"}"><span>${state.errorMode ? ICON.note : ICON.check}</span><div><strong>${state.errorMode ? "深度复盘模式已开启" : "当前是纯刷题模式"}</strong><small>${state.errorMode ? "答错后可记录错因与个人提醒，错题本支持按错因筛选。" : "答错后只看官方答案与复习安排，不出现任何笔记输入区域。"}</small></div></div>
        <div class="mode-compare">
          <div><b>关闭时</b><span>界面保持干净：没有错因标签、没有笔记框、没有错因筛选，适合只想刷题记答案的人。</span></div>
          <div><b>开启时</b><span>答错后可一键选错因、写最多 200 字个人笔记；错题重做与背题时回看，错题本可按错因筛选。</span></div>
        </div>
        ${noteCount ? `<p class="saved-note-count">本机已有 <b>${noteCount}</b> 道题的笔记；关闭模式只会隐藏，不会删除。</p>` : ""}
        <button class="btn ${state.errorMode ? "btn-ghost" : "btn-primary"} note-mode-toggle" data-action="toggle-error-mode">${state.errorMode ? "关闭，回到纯刷题" : "开启错因笔记模式"}</button>
        <button class="btn ${state.errorMode ? "btn-primary" : "btn-ghost"} note-mode-done" data-action="close-note-mode">完成</button>
      </section>
    </div>`;
  }

  function renderFeedbackSheet() {
    const vibrateSupported = typeof navigator.vibrate === "function";
    return `<div class="sheet-overlay feedback-overlay" data-action="overlay-close">
      <section class="sheet feedback-sheet" role="dialog" aria-modal="true" aria-label="振动与提示音效设置">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>振动与提示音效</h2><button class="sheet-close" data-action="close-feedback" aria-label="关闭振动与提示音效设置">×</button></div>
        <p class="feedback-lead">答题后给你一个即时确认。振动和音效互相独立，可全关、只留一种或两种都开；所有音效都在本机实时合成，不需要联网或下载音频。</p>
        <div class="feedback-patterns">
          <div class="ok"><span>✓</span><div><strong>答对</strong><small>短振一下 · 上行双音 C5 → A5</small></div></div>
          <div class="no"><span>×</span><div><strong>答错</strong><small>双振节律 · 下行双音 D♯4 → A♯3</small></div></div>
        </div>
        <div class="feedback-switches large">
          <button class="${state.feedback.haptics ? "active" : ""}" data-action="toggle-haptics" aria-pressed="${state.feedback.haptics}">${ICON.vibrate}<span>振动反馈</span><b>${state.feedback.haptics ? "已开启" : "已关闭"}</b></button>
          <button class="${state.feedback.sounds ? "active" : ""}" data-action="toggle-sounds" aria-pressed="${state.feedback.sounds}">${ICON.sound}<span>提示音效</span><b>${state.feedback.sounds ? "已开启" : "已关闭"}</b></button>
        </div>
        <div class="feedback-preview"><span>试听当前设置</span><button data-action="test-feedback-right">${ICON.sound}答对</button><button data-action="test-feedback-wrong">${ICON.sound}答错</button></div>
        <div class="feedback-device-note ${vibrateSupported ? "supported" : "unsupported"}">${vibrateSupported ? "当前浏览器支持振动反馈。" : "当前浏览器不支持网页振动；iPhone Safari 通常也没有振动接口，可以单独开启提示音效。"}</div>
        <button class="btn btn-primary" data-action="close-feedback">完成</button>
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
    const sprintReason = s.sprintReasons?.[q.index] || "";
    const sprintReasonLabel = { due: "到期复习", new: "薄弱章节新题", reinforce: "巩固题" }[sprintReason] || "";
    const savedNote = state.notes[q.index];
    const wrongFilterLabel = s.mode === "wrong" ? (ui.wrongFilter === "all" ? "全部错因" : ui.wrongFilter === "none" ? "未标记" : ui.wrongFilter) : "";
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
            <button class="icon-btn note-toggle ${state.errorMode ? "active" : ""}" data-action="open-note-mode" aria-label="错因笔记模式设置">${ICON.note}</button>
            <button class="icon-btn feedback-toggle ${state.feedback.haptics || state.feedback.sounds ? "active" : ""}" data-action="open-feedback" aria-label="振动与提示音效设置">${ICON.sound}</button>
            <button class="icon-btn font-toggle" data-action="open-font" aria-label="刷题字体设置">Aa</button>
            <button class="icon-btn star ${starred ? "active" : ""}" data-action="toggle-star" aria-label="${starred ? "取消收藏" : "收藏这道题"}">${ICON.star}</button>
          </div>
        </header>
        <div class="progress-track" aria-label="练习进度"><i style="width:${progress}%"></i></div>
        <div class="practice-content">
          <div class="q-meta">
            <span class="badge ${typeClass}">${escapeHtml(q.typeLabel)}</span>
            ${sprintReasonLabel ? `<span class="badge sprint-reason ${sprintReason}">${sprintReasonLabel}</span>` : ""}
            ${s.scope ? `<button class="practice-scope-chip" data-action="open-practice-scope">${ICON.target}<span>${SCOPE_LABELS[s.scope] || "全部题目"}</span>${ICON.chevronRight}</button>` : ""}
            ${s.mode === "wrong" && state.errorMode ? `<button class="wrong-filter-chip" data-action="open-reason-filter">${ICON.note}<span>${escapeHtml(wrongFilterLabel)}</span>${ICON.chevronRight}</button>` : ""}
            ${s.review ? `<span class="badge review">答案已展开</span>` : ""}
            <span class="q-origin">本轮 ${s.pos + 1}/${s.indices.length} · 原题库 #${q.index}</span>
          </div>
          <article class="question-card ${densityClass}" aria-label="第 ${s.pos + 1} 题">
            <h1 class="question-stem ${q.type === "judge" ? "judge-stem" : ""}">${plainStem}</h1>
            ${isFill ? renderFill(q, ans, s) : renderOptions(q, ans, s)}
            ${(isMulti || isFill) && !revealed ? `<div class="submit-wrap"><button class="btn btn-primary" data-action="submit" ${canSubmit ? "" : "disabled"}>${submitText}</button></div>` : ""}
          </article>
          ${s.review ? `<section class="review-answer"><div class="official-answer">${officialAnswerHtml(q, ans, false, s)}</div>${state.errorMode && savedNote && (savedNote.reason || savedNote.text) ? `<div class="saved-note"><div><span>${ICON.note}</span><strong>我的错因笔记</strong>${savedNote.reason ? `<em>${escapeHtml(savedNote.reason)}</em>` : ""}</div>${savedNote.text ? `<p>${escapeHtml(savedNote.text)}</p>` : ""}</div>` : ""}</section>` : renderFeedback(q, ans, s)}
        </div>
        <footer class="practice-footer" aria-label="题目导航">
          <button class="footer-side" data-action="prev" ${s.pos === 0 ? "disabled" : ""} aria-label="上一题">${ICON.chevronLeft}<span>上一题</span></button>
          <div class="footer-main">${mainFooter}${footerDots}</div>
          ${rightFooter}
        </footer>
        ${ui.sheetOpen ? renderSheet(s) : ""}
        ${ui.fontOpen ? renderFontSheet() : ""}
        ${ui.reasonFilterOpen ? renderReasonFilterSheet() : ""}
        ${ui.noteModeOpen ? renderNoteModeSheet() : ""}
        ${ui.feedbackOpen ? renderFeedbackSheet() : ""}
        ${ui.scopeOpen ? renderPracticeScopeSheet(s) : ""}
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

  function renderMock() {
    const mock = state.activeMock;
    const q = mockCurrentQuestion();
    const ans = officialFor(q.index);
    const values = mockValuesFor(q.index);
    const fillValues = q.type === "fill" ? Array.from({ length: q.blanks }, (_, i) => values[i] || "") : [];
    const s = { selected: q.type === "fill" ? [] : values, fillValues, review: false, result: null };
    const answeredCount = mock.questionIds.filter(index => mockIsAnswered(byIndex.get(index), mockValuesFor(index))).length;
    const progress = ((mock.index + 1) / mock.questionIds.length) * 100;
    const isLast = mock.index === mock.questionIds.length - 1;
    const plainStem = escapeHtml(q.stem).replaceAll("\n", "<br>");
    const contentLoad = (q.stem + q.options.map(option => option.text).join("")).replace(/\s/g, "").length;
    const densityClass = [
      contentLoad >= 180 ? "ultra-dense" : contentLoad >= 110 ? "dense" : "",
      q.type === "multiple" && q.stem.length >= 180 ? "material-dense" : "",
    ].filter(Boolean).join(" ");
    return `<div class="app-shell">
      <main class="screen practice-screen mock-screen">
        <header class="practice-top">
          <button class="icon-btn" data-action="mock-exit" aria-label="暂时退出模考">${ICON.chevronLeft}</button>
          <div class="practice-heading"><strong>限时模考</strong><small>${mock.preset} 题 · ${mock.durationSec / 60} 分钟 · 已答 ${answeredCount}/${mock.preset}</small></div>
          <div class="mock-clock"><span>${ICON.timer}</span><b id="mockTimer">${formatClock(Math.ceil(mockRemainingMs() / 1000))}</b></div>
        </header>
        <div class="progress-track" aria-label="模考进度"><i style="width:${progress}%"></i></div>
        <div class="practice-content">
          <div class="q-meta">
            <span class="badge ${q.type}">${escapeHtml(q.typeLabel)}</span>
            <span class="badge review">${topicMetaOf(topicOf(q.index)).label}</span>
            <span class="q-origin">第 ${mock.index + 1}/${mock.preset} 题 · 原题库 #${q.index}</span>
          </div>
          <article class="question-card ${densityClass}" aria-label="模考第 ${mock.index + 1} 题">
            <h1 class="question-stem ${q.type === "judge" ? "judge-stem" : ""}">${plainStem}</h1>
            ${q.type === "fill" ? renderFill(q, ans, s) : renderOptions(q, ans, s)}
          </article>
          <div class="mock-hint">${ICON.eye}<span>模考中不显示答案，可以返回修改；全部交卷后统一判分和复盘。</span></div>
        </div>
        <footer class="practice-footer" aria-label="模考导航">
          <button class="footer-side" data-action="mock-prev" ${mock.index === 0 ? "disabled" : ""} aria-label="上一题">${ICON.chevronLeft}<span>上一题</span></button>
          <div class="footer-main"><button class="btn btn-primary" data-action="mock-next">${isLast ? "检查并交卷" : "下一题"} ${isLast ? ICON.check : ICON.arrowRight}</button></div>
          <button class="footer-side" data-action="open-mock-sheet" aria-label="打开模考答题卡">${ICON.card}<span>答题卡</span></button>
        </footer>
        ${ui.mockSheetOpen ? renderMockSheet(mock) : ""}
      </main>
    </div>`;
  }

  function renderMockSheet(mock) {
    const cells = mock.questionIds.map((index, pos) => {
      const q = byIndex.get(index);
      const done = mockIsAnswered(q, mockValuesFor(index));
      return `<button class="sheet-cell mock-cell ${done ? "done" : ""} ${pos === mock.index ? "current" : ""}" data-mock-jump="${pos}" aria-label="模考第 ${pos + 1} 题${done ? "，已答" : "，未答"}">${pos + 1}</button>`;
    }).join("");
    return `<div class="sheet-overlay" data-action="overlay-close">
      <section class="sheet mock-sheet" role="dialog" aria-modal="true" aria-label="模考答题卡">
        <div class="sheet-grabber"></div>
        <div class="sheet-head"><h2>模考答题卡 · ${mock.preset} 题</h2><button class="sheet-close" data-action="close-mock-sheet" aria-label="关闭模考答题卡">×</button></div>
        <div class="sheet-legend"><span class="legend-item"><i class="legend-dot done"></i>已答</span><span class="legend-item"><i class="legend-dot"></i>未答</span><span class="legend-item">点击题号跳转，交卷前可反复修改</span></div>
        <div class="sheet-grid mock-grid">${cells}</div>
        <button class="btn btn-primary mock-sheet-submit" data-action="request-submit-mock">${ICON.check} 检查并交卷</button>
      </section>
    </div>`;
  }

  function renderMockReport() {
    const report = state.lastMockReport;
    const correct = report.items.filter(item => item.finalCorrect).length;
    const pending = report.items.filter(item => item.pending).length;
    const score = reportScore(report);
    const byType = Object.fromEntries(Object.keys(TYPE_LABELS).map(type => [type, { correct: 0, total: 0 }]));
    for (const item of report.items) {
      const type = byIndex.get(item.index).type;
      byType[type].total++;
      if (item.finalCorrect) byType[type].correct++;
    }
    const rows = report.items.map(item => {
      const q = byIndex.get(item.index);
      const ans = officialFor(item.index);
      const status = item.pending ? "pending" : item.finalCorrect ? "correct" : "wrong";
      const statusText = item.pending ? "填空待自评" : item.finalCorrect ? "答对" : "答错";
      const userText = displayUserAnswer(q, item.userAnswer);
      return `<article class="report-item ${status}" id="report-item-${item.index}">
        <div class="report-item-head"><span><b>#${item.index}</b><em>${q.typeLabel}</em><small>${topicMetaOf(topicOf(item.index)).label}</small></span><strong>${statusText}</strong></div>
        <p class="report-stem">${escapeHtml(q.stem).replaceAll("\n", "<br>")}</p>
        <div class="report-answer-row"><span>你的答案：<b>${escapeHtml(userText)}</b></span><div class="official-answer">${officialAnswerHtml(q, ans, true)}</div></div>
        ${item.pending ? `<div class="report-self"><span>与官方答案文字不完全一致，请对照后自评：</span><div><button class="btn btn-sm btn-soft-green" data-action="mock-self-right" data-index="${item.index}">我写对了</button><button class="btn btn-sm btn-soft-red" data-action="mock-self-wrong" data-index="${item.index}">算错</button></div></div>` : ""}
      </article>`;
    }).join("");
    return `<div class="app-shell report-shell">
      <main class="screen mock-report-screen">
        <header class="report-top">
          <button class="icon-btn" data-action="home" aria-label="返回首页">${ICON.chevronLeft}</button>
          <div><small>MOCK EXAM REPORT</small><strong>模考成绩单</strong></div>
          <span class="report-preset">${report.items.length} 题 · ${report.durationSec / 60} 分钟</span>
        </header>
        <div class="report-body">
          <section class="report-hero">
            <div><span>本次得分</span><div class="report-score">${score}<small>分</small></div><em class="${pending ? "pending" : ""}">${pending ? `还有 ${pending} 题填空待确认` : report.autoSubmitted ? "到点自动交卷" : "已完成交卷"}</em></div>
            <div class="report-hero-side"><div><b>${correct}<small>/${report.items.length}</small></b><span>答对题数</span></div><div><b>${formatClock(report.timeUsedSec)}</b><span>本次用时</span></div></div>
          </section>
          <div class="report-type-grid">
            ${Object.entries(byType).map(([type, bucket]) => `<div><span class="type-dot ${type}"></span><strong>${bucket.correct}<small>/${bucket.total}</small></strong><small>${TYPE_LABELS[type]}</small></div>`).join("")}
          </div>
          ${pending ? `<div class="report-pending-note">${ICON.note}<span>填空题的自动比对只是严格匹配；请在下方待自评题中判定“我写对了”或“算错”，确认后成绩和错题记录会更新。</span></div>` : ""}
          <div class="section-title-row"><h2>逐题复盘</h2><span>答错与未答题已排入记忆复习</span></div>
          <div class="report-list">${rows}</div>
          <button class="btn btn-primary report-home" data-action="home">回到首页 ${ICON.arrowRight}</button>
        </div>
      </main>
    </div>`;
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
      correct = isFillAnswerCorrect(q, s.fillValues, ans);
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
      recordAnswer(q.index, values, correct);
      s.saved = true;
      saveState();
    }
    s.correct = correct;
    s.result = correct ? "correct" : "wrong";
    s.scrollToFeedback = true;
    triggerAnswerFeedback(correct);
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
    if (target === "practice") return startContinueSequence();
    if (target === "random") {
      if (!resumeOrCreateRandom(null)) toast("题库暂时无法开始随机练习");
      return;
    }
    if (target === "review") return startSession("review", questions.map(q => q.index), nextUnanswered(1).index - 1, "背题速览");
    if (target === "wrong") {
      ui.wrongFilter = "all";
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
    if (target === "sequence") return startContinueSequence();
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
    if (option) return ui.view === "mock" ? chooseMockOption(option.dataset.option) : chooseOption(option.dataset.option);
    const jump = event.target.closest("[data-jump]");
    if (jump) return jumpTo(Number(jump.dataset.jump));
    const mockJumpButton = event.target.closest("[data-mock-jump]");
    if (mockJumpButton) return mockJump(Number(mockJumpButton.dataset.mockJump));
    const nav = event.target.closest("[data-nav]");
    if (nav) return handleNav(nav.dataset.nav);
    const startType = event.target.closest("[data-start-type]");
    if (startType) {
      const type = startType.dataset.startType;
      const list = questions.filter(q => q.type === type);
      const label = list[0]?.typeLabel || "专项";
      const counts = scopeCounts(type);
      const preferred = ["unseen", "wrong", "all"].find(scope => counts[scope] > 0);
      return launchScopedSession("type", preferred, type, `${label}专项`);
    }
    const startTypeRandom = event.target.closest("[data-start-type-random]");
    if (startTypeRandom) {
      const type = startTypeRandom.dataset.startTypeRandom;
      return resumeOrCreateRandom(type);
    }
    const startSprintButton = event.target.closest("[data-start-sprint]");
    if (startSprintButton) return startSprint(Number(startSprintButton.dataset.startSprint));
    const startMockButton = event.target.closest("[data-start-mock]");
    if (startMockButton) return startMock(Number(startMockButton.dataset.startMock), Number(startMockButton.dataset.minutes) || null);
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
      return startContinueSequence();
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
    if (action === "open-exam-setup") {
      ui.examSetupOpen = true;
      ui.predictionOpen = false;
      ui.sprintSetupOpen = false;
      ui.mockSetupOpen = false;
      return render();
    }
    if (action === "close-exam-setup") {
      ui.examSetupOpen = false;
      state.examSetupDismissed = true;
      saveState();
      return render();
    }
    if (action === "save-exam-date") {
      const value = document.getElementById("examDateInput")?.value || "";
      const date = parseDateKey(value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (!date || date < today) {
        toast("请选择今天或之后的考试日期");
        return;
      }
      state.examDate = value;
      state.examSetupDismissed = true;
      rescheduleReviewsForExam();
      saveState();
      ui.examSetupOpen = false;
      render();
      toast(`已设置考试日期：${date.toLocaleDateString("zh-CN", { month: "long", day: "numeric" })}`);
      return;
    }
    if (action === "clear-exam-date") {
      state.examDate = null;
      state.examSetupDismissed = true;
      rescheduleReviewsForExam();
      saveState();
      ui.examSetupOpen = false;
      render();
      toast("已清除考试日期");
      return;
    }
    if (action === "open-prediction") {
      ui.predictionOpen = true;
      ui.sprintSetupOpen = false;
      ui.mockSetupOpen = false;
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
    if (action === "review-queue") return startReviewQueue();
    if (action === "open-sprint-setup") {
      ui.sprintSetupOpen = true;
      ui.mockSetupOpen = false;
      ui.predictionOpen = false;
      return render();
    }
    if (action === "close-sprint-setup") {
      ui.sprintSetupOpen = false;
      return render();
    }
    if (action === "open-mock-setup") {
      ui.mockSetupOpen = true;
      ui.sprintSetupOpen = false;
      ui.predictionOpen = false;
      return render();
    }
    if (action === "close-mock-setup") {
      ui.mockSetupOpen = false;
      return render();
    }
    if (action === "resume-mock") return resumeMock();
    if (action === "mock-exit") {
      ui.mockSheetOpen = false;
      return goHome();
    }
    if (action === "mock-prev") return mockMove(-1);
    if (action === "mock-next") return mockMove(1);
    if (action === "open-mock-sheet") {
      ui.mockSheetOpen = true;
      return render();
    }
    if (action === "close-mock-sheet") {
      ui.mockSheetOpen = false;
      return render();
    }
    if (action === "request-submit-mock") return requestSubmitMock();
    if (action === "mock-self-right" || action === "mock-self-wrong") {
      return resolveMockFill(Number(actionEl.dataset.index), action === "mock-self-right");
    }
    if (action === "set-reason") {
      const q = currentQuestion();
      if (!q) return;
      const note = ensureNote(q.index);
      note.reason = note.reason === actionEl.dataset.reason ? "" : actionEl.dataset.reason;
      note.updatedAt = Date.now();
      if (!note.reason && !note.text) delete state.notes[q.index];
      saveState();
      const y = document.querySelector(".practice-content")?.scrollTop || 0;
      render();
      requestAnimationFrame(() => {
        const content = document.querySelector(".practice-content");
        if (content) content.scrollTop = y;
      });
      return;
    }
    if (action === "open-note-mode") {
      ui.noteModeOpen = true;
      ui.fontOpen = false;
      ui.reasonFilterOpen = false;
      ui.feedbackOpen = false;
      return render();
    }
    if (action === "close-note-mode") {
      ui.noteModeOpen = false;
      return render();
    }
    if (action === "open-feedback") {
      ui.feedbackOpen = true;
      ui.fontOpen = false;
      ui.noteModeOpen = false;
      ui.sheetOpen = false;
      return render();
    }
    if (action === "close-feedback") {
      ui.feedbackOpen = false;
      return render();
    }
    if (action === "toggle-error-mode") {
      state.errorMode = !state.errorMode;
      if (!state.errorMode) ui.wrongFilter = "all";
      saveState();
      render();
      toast(state.errorMode ? "错因笔记模式已开启" : "已关闭，回到纯刷题模式");
      return;
    }
    if (action === "open-practice-scope") {
      ui.scopeOpen = true;
      ui.reasonFilterOpen = false;
      ui.feedbackOpen = false;
      return render();
    }
    if (action === "start-star-random") {
      const stars = Number(actionEl.dataset.stars);
      const scopeMap = { 0: "zero", 1: "one", 2: "two", 3: "three" };
      const scope = scopeMap[stars];
      if (!scope) return;
      if (!startNewRandomRound(scope, null, `随机练习 · ${stars}星专练`)) toast(`${stars}星题池暂时没有题目`);
      return;
    }
    if (action === "close-practice-scope") {
      ui.scopeOpen = false;
      return render();
    }
    if (action === "set-practice-scope") {
      const s = ui.session;
      const scope = actionEl.dataset.scope;
      if (!s || !["sequence", "random", "type"].includes(s.mode) || !["unseen", "zero", "one", "two", "three", "under3", "wrong", "all"].includes(scope)) return;
      if (scope === s.scope) {
        ui.scopeOpen = false;
        return render();
      }
      if (s.mode === "random" || s.typeRandom) {
        ui.scopeOpen = false;
        if (!startNewRandomRound(scope, s.typeFilter || null, s.title)) toast("这个范围下暂时没有题目");
        return;
      }
      let ids = indicesForScope(scope, s.typeFilter);
      ids.sort((a, b) => a - b);
      if (!ids.length) {
        toast("这个范围下暂时没有题目");
        return;
      }
      ui.scopeOpen = false;
      return startSession(s.mode, ids, 0, s.title, { scope, typeFilter: s.typeFilter || null, typeRandom: !!s.typeRandom });
    }
    if (action === "open-reason-filter") {
      ui.reasonFilterOpen = true;
      return render();
    }
    if (action === "close-reason-filter") {
      ui.reasonFilterOpen = false;
      return render();
    }
    if (action === "set-wrong-filter") {
      const value = actionEl.dataset.reason;
      ui.wrongFilter = value;
      ui.reasonFilterOpen = false;
      const ids = wrongIndices().filter(index => {
        const reason = state.notes[index]?.reason;
        if (value === "all") return true;
        if (value === "none") return !REASONS.includes(reason);
        return reason === value;
      });
      if (!ids.length) {
        toast("这个错因下暂时没有错题");
        return render();
      }
      return startSession("wrong", ids, 0, "错题本");
    }
    if (action === "toggle-haptics") {
      state.feedback.haptics = !state.feedback.haptics;
      saveState();
      render();
      toast(`振动反馈已${state.feedback.haptics ? "开启" : "关闭"}`);
      return;
    }
    if (action === "toggle-sounds") {
      state.feedback.sounds = !state.feedback.sounds;
      saveState();
      render();
      toast(`提示音效已${state.feedback.sounds ? "开启" : "关闭"}`);
      return;
    }
    if (action === "test-feedback-right") {
      triggerAnswerFeedback(true, true);
      return;
    }
    if (action === "test-feedback-wrong") {
      triggerAnswerFeedback(false, true);
      return;
    }
    if (action === "overlay-close" && event.target.classList.contains("sheet-overlay")) {
      if (ui.examSetupOpen) {
        state.examSetupDismissed = true;
        saveState();
      }
      ui.sheetOpen = false;
      ui.fontOpen = false;
      ui.predictionOpen = false;
      ui.sprintSetupOpen = false;
      ui.mockSetupOpen = false;
      ui.mockSheetOpen = false;
      ui.reasonFilterOpen = false;
      ui.examSetupOpen = false;
      ui.noteModeOpen = false;
      ui.feedbackOpen = false;
      ui.scopeOpen = false;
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
    if (event.target.id === "examDateInput") {
      const preview = document.getElementById("examDatePreview");
      const date = parseDateKey(event.target.value);
      if (!preview) return;
      if (!date) {
        preview.textContent = "选择今天或之后的日期";
        return;
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const days = daysBetweenLocal(today, date);
      if (days < 0) preview.textContent = "这个日期已经过去，请重新选择";
      else if (days === 0) preview.textContent = "就是今天 · 只回看错题笔记，不再开新题";
      else if (days <= 7) preview.textContent = `距考试 ${days} 天 · 进入考前冲刺，优先复习、错题和模考`;
      else preview.textContent = `距考试 ${days} 天 · 新题建议最晚在考前 7 天收尾`;
      return;
    }
    const noteInput = event.target.closest("[data-note-index]");
    if (noteInput) {
      const index = Number(noteInput.dataset.noteIndex);
      const note = ensureNote(index);
      note.text = noteInput.value.slice(0, 200);
      note.updatedAt = Date.now();
      if (!note.reason && !note.text) delete state.notes[index];
      saveState();
      return;
    }
    const input = event.target.closest("[data-fill-index]");
    if (!input) return;
    const i = Number(input.dataset.fillIndex);
    if (ui.view === "mock" && state.activeMock) {
      const q = mockCurrentQuestion();
      const values = Array.from({ length: q.blanks }, (_, pos) => mockValuesFor(q.index)[pos] || "");
      values[i] = input.value;
      state.activeMock.answers[q.index] = values;
      saveState();
      return;
    }
    if (!ui.session) return;
    ui.session.fillValues[i] = input.value;
    const button = document.querySelector('[data-action="submit"]');
    if (button) {
      const ready = ui.session.fillValues.every(v => v.trim().length > 0);
      button.disabled = !ready;
    }
  }

  function handleKey(event) {
    if (event.key === "Escape" && (ui.sheetOpen || ui.fontOpen || ui.predictionOpen || ui.sprintSetupOpen || ui.mockSetupOpen || ui.mockSheetOpen || ui.reasonFilterOpen || ui.examSetupOpen || ui.noteModeOpen || ui.feedbackOpen || ui.scopeOpen)) {
      if (ui.examSetupOpen) {
        state.examSetupDismissed = true;
        saveState();
      }
      ui.sheetOpen = false;
      ui.fontOpen = false;
      ui.predictionOpen = false;
      ui.sprintSetupOpen = false;
      ui.mockSetupOpen = false;
      ui.mockSheetOpen = false;
      ui.reasonFilterOpen = false;
      ui.examSetupOpen = false;
      ui.noteModeOpen = false;
      ui.feedbackOpen = false;
      ui.scopeOpen = false;
      render();
    }
  }

  async function boot() {
    try {
      const [bankResponse, answerResponse, topicResponse] = await Promise.all([
        fetch("./data/questions.min.json"),
        fetch("./data/official-answers.min.json"),
        fetch("./data/topics.min.json"),
      ]);
      if (!bankResponse.ok || !answerResponse.ok || !topicResponse.ok) throw new Error("题库文件加载失败");
      [bank, official, topicBank] = await Promise.all([bankResponse.json(), answerResponse.json(), topicResponse.json()]);
      questions = bank.questions;
      byIndex = new Map(questions.map(q => [q.index, q]));
      if (questions.length !== TOTAL || Object.keys(official.answers).length !== TOTAL) throw new Error("题库校验失败");
      const topicIds = new Set(topicBank.topics.map(topic => topic.id));
      questionTopics = new Map();
      for (const q of questions) {
        const topic = topicBank.questionTopics[String(q.index)];
        if (!topicIds.has(topic)) throw new Error(`题目 ${q.index} 缺少章节标签`);
        questionTopics.set(q.index, topic);
      }
      // Drop any stale or malformed local records without touching valid progress.
      for (const key of Object.keys(state.records)) if (!byIndex.has(Number(key))) delete state.records[key];
      state.favorites = [...new Set(state.favorites.filter(i => byIndex.has(i)))];
      if (!state.examDate && !state.examSetupDismissed) ui.examSetupOpen = true;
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
