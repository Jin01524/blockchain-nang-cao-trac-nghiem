import {
  OPTION_LETTERS,
  buildSessionQuestions,
  formatDateTimeVi,
  formatDuration,
  gradeAttempt,
  validateStudentName,
} from "./quiz-engine.js?v=6";
import {
  DEFAULT_SUBJECT_ID,
  VALID_SUBJECT_IDS,
  clearActiveSession,
  clearAllHistory,
  computeHistorySummary,
  deleteAttemptById,
  getActiveSession,
  getHistory,
  getLastStudentName,
  getRecentWrongQuestionIds,
  importHistoryPayload,
  normalizeSubjectId,
  saveActiveSession,
  saveAttemptToHistory,
  saveLastStudentName,
} from "./storage.js?v=6";

const SUBJECTS = {
  blockchain: {
    id: "blockchain",
    shortName: "Blockchain",
    title: "Blockchain nâng cao",
    windowLabel: "Cửa sổ 1 · Blockchain nâng cao",
    defaultBankSize: 80,
  },
  qlda: {
    id: "qlda",
    shortName: "Quản lý dự án",
    title: "Quản lý dự án",
    windowLabel: "Cửa sổ 2 · Quản lý dự án",
    defaultBankSize: 100,
  },
};

function getSubjectMeta(subjectId) {
  return SUBJECTS[normalizeSubjectId(subjectId)];
}

function getOtherSubjectId(subjectId) {
  return normalizeSubjectId(subjectId) === "blockchain" ? "qlda" : "blockchain";
}

function getModeLabel(mode, subjectId = DEFAULT_SUBJECT_ID) {
  const safeSubject = normalizeSubjectId(subjectId);
  const bankSize = state.banks[safeSubject]?.length || getSubjectMeta(safeSubject).defaultBankSize;
  if (mode === "random-50") return `Ngẫu nhiên 50/${bankSize} câu`;
  if (mode === "all" || mode === "all-80" || mode === "all-100") return `Toàn bộ ${bankSize} câu`;
  if (mode === "wrong-only") return "Ôn câu từng làm sai";
  return mode;
}

const state = {
  banks: {
    blockchain: [],
    qlda: [],
  },
  splitMode: "both", // 'both' | 'blockchain' | 'qlda'
  activeSession: null,
  currentResult: null,
  reviewFilter: "all",
  historyFilter: "",
  historySubjectFilter: "all", // 'all' | 'blockchain' | 'qlda'
  timerId: null,
  pendingClearTarget: null, // { type: 'all'|'subject', subjectId?: string } | { type: 'one', id: string, label: string }
  highlightTimerId: null,
};

function buildSubjectEls(subjectId) {
  return {
    windowCard: document.getElementById(`window-${subjectId}`),
    bankCountPill: document.getElementById(`bank-count-${subjectId}`),
    navBtn: document.getElementById(`nav-win-${subjectId}-btn`),
    navBadge: document.getElementById(`nav-badge-${subjectId}`),
    statAttempts: document.getElementById(`stat-${subjectId}-attempts`),
    statBest: document.getElementById(`stat-${subjectId}-best`),
    statAvg: document.getElementById(`stat-${subjectId}-avg`),
    statMastered: document.getElementById(`stat-${subjectId}-mastered`),
    resumeBanner: document.getElementById(`resume-banner-${subjectId}`),
    resumeMeta: document.getElementById(`resume-meta-${subjectId}`),
    resumeBtn: document.getElementById(`resume-btn-${subjectId}`),
    discardBtn: document.getElementById(`discard-btn-${subjectId}`),
    form: document.getElementById(`start-form-${subjectId}`),
    modeWrongRadio: document.getElementById(`mode-${subjectId === "blockchain" ? "bc" : "qlda"}-wrong-only`),
    modeDefaultRadio: document.getElementById(`mode-${subjectId === "blockchain" ? "bc" : "qlda"}-random-50`),
    wrongBadge: document.getElementById(`wrong-badge-${subjectId}`),
    shuffleInput: document.getElementById(`shuffle-${subjectId === "blockchain" ? "bc" : "qlda"}`),
    instantInput: document.getElementById(`instant-${subjectId === "blockchain" ? "bc" : "qlda"}`),
  };
}

const els = {
  mainContent: document.getElementById("main-content"),
  loadStatus: document.getElementById("load-status"),
  loadStatusText: document.getElementById("load-status-text"),

  viewHome: document.getElementById("view-home"),
  viewQuiz: document.getElementById("view-quiz"),
  viewResult: document.getElementById("view-result"),

  homeHeading: document.getElementById("home-heading"),
  quizHeading: document.getElementById("quiz-heading"),
  resultHeading: document.getElementById("result-heading"),

  navHomeBtn: document.getElementById("nav-home-btn"),
  navHistoryBtn: document.getElementById("nav-history-btn"),
  themeToggleBtn: document.getElementById("theme-toggle-btn"),

  splitWindowsGrid: document.getElementById("split-windows-grid"),
  splitLayoutBothBtn: document.getElementById("split-layout-both-btn"),
  splitLayoutBcBtn: document.getElementById("split-layout-bc-btn"),
  splitLayoutQldaBtn: document.getElementById("split-layout-qlda-btn"),

  studentProfileForm: document.getElementById("student-profile-form"),
  studentNameInput: document.getElementById("student-name"),
  nameErrorText: document.getElementById("name-error-text"),

  subjects: {
    blockchain: buildSubjectEls("blockchain"),
    qlda: buildSubjectEls("qlda"),
  },

  historySection: document.getElementById("history-section"),
  historySubjectBtns: document.querySelectorAll(".history-subject-btn"),
  historySearchForm: document.getElementById("history-search-form"),
  historyFilterInput: document.getElementById("history-filter-input"),
  exportHistoryBtn: document.getElementById("export-history-btn"),
  importHistoryBtn: document.getElementById("import-history-btn"),
  importFileInput: document.getElementById("import-file-input"),
  clearHistoryBtn: document.getElementById("clear-history-btn"),
  historyEmpty: document.getElementById("history-empty"),
  historyTableRegion: document.getElementById("history-table-region"),
  historyTbody: document.getElementById("history-tbody"),

  // Quiz view
  quizSwitchSubjectBtn: document.getElementById("quiz-switch-subject-btn"),
  quizSubjectBadge: document.getElementById("quiz-subject-badge"),
  quizStudentBadge: document.getElementById("quiz-student-badge"),
  quizModeBadge: document.getElementById("quiz-mode-badge"),
  quizAnsweredText: document.getElementById("quiz-answered-text"),
  quizProgressBar: document.getElementById("quiz-progress-bar"),
  quizElapsed: document.getElementById("quiz-elapsed"),
  toggleLayoutBtn: document.getElementById("toggle-layout-btn"),
  quizExitBtn: document.getElementById("quiz-exit-btn"),
  quizSubmitBtn: document.getElementById("quiz-submit-btn"),
  sidebarSubmitBtn: document.getElementById("sidebar-submit-btn"),

  quizSinglePane: document.getElementById("quiz-single-pane"),
  quizAllPane: document.getElementById("quiz-all-pane"),
  qIndexBadge: document.getElementById("q-index-badge"),
  qOriginBadge: document.getElementById("q-origin-badge"),
  qTopicBadge: document.getElementById("q-topic-badge"),
  flagQuestionBtn: document.getElementById("flag-question-btn"),
  qPromptText: document.getElementById("q-prompt-text"),
  qOptionsList: document.getElementById("q-options-list"),
  instantFeedbackBox: document.getElementById("instant-feedback-box"),
  instantFeedbackStatus: document.getElementById("instant-feedback-status"),
  instantFeedbackExplanation: document.getElementById("instant-feedback-explanation"),
  prevQuestionBtn: document.getElementById("prev-question-btn"),
  clearChoiceBtn: document.getElementById("clear-choice-btn"),
  nextQuestionBtn: document.getElementById("next-question-btn"),
  navSummaryCount: document.getElementById("nav-summary-count"),
  questionGrid: document.getElementById("question-grid"),

  // Result view
  resultModeLabel: document.getElementById("result-mode-label"),
  resultStudentMeta: document.getElementById("result-student-meta"),
  resultScoreBox: document.getElementById("result-score-box"),
  resultScore10: document.getElementById("result-score-10"),
  resultScoreFraction: document.getElementById("result-score-fraction"),
  resCorrectCount: document.getElementById("res-correct-count"),
  resWrongCount: document.getElementById("res-wrong-count"),
  resBlankCount: document.getElementById("res-blank-count"),
  resDuration: document.getElementById("res-duration"),
  retakeRandomBtn: document.getElementById("retake-random-btn"),
  retryWrongBtn: document.getElementById("retry-wrong-btn"),
  backHomeBtn: document.getElementById("back-home-btn"),
  topicBreakdownList: document.getElementById("topic-breakdown-list"),
  reviewList: document.getElementById("review-list"),
  fltAllCount: document.getElementById("flt-all-count"),
  fltWrongCount: document.getElementById("flt-wrong-count"),
  fltBlankCount: document.getElementById("flt-blank-count"),
  fltCorrectCount: document.getElementById("flt-correct-count"),
  filterButtons: document.querySelectorAll(".filter-btn"),

  // Dialogs & live region
  dialogSubmitConfirm: document.getElementById("dialog-submit-confirm"),
  submitDialogMessage: document.getElementById("submit-dialog-message"),
  dialogExitConfirm: document.getElementById("dialog-exit-confirm"),
  dialogClearConfirm: document.getElementById("dialog-clear-confirm"),
  clearDialogMessage: document.getElementById("clear-dialog-message"),
  srAnnouncer: document.getElementById("sr-announcer"),
  toastMessage: document.getElementById("toast-message"),
};

// --- Accessibility: Live region & :user-invalid ARIA sync ---
let announceTimer = null;
let announcedField = null;
const flaggedAria = new WeakSet();
const announcedSet = new WeakSet();
const fallbackDirty = new WeakMap();
const supportsUserInvalid = typeof CSS !== "undefined" && CSS.supports?.("selector(:user-invalid)");

function linkError(el, shown) {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute("aria-describedby") || "")
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
  else el.removeAttribute("aria-describedby");
}

function announceError(el) {
  const errEl = document.getElementById(el.dataset.error);
  if (!errEl) return;
  const label = el.labels?.[0] ? `${el.labels[0].textContent.replace("*", "").trim()}: ` : "";
  clearTimeout(announceTimer);
  els.srAnnouncer.textContent = "";
  announcedField = el;
  announceTimer = setTimeout(() => {
    els.srAnnouncer.textContent = label + errEl.textContent.replace(/\s+/g, " ").trim();
  }, 450);
}

function validateNameControl() {
  const check = validateStudentName(els.studentNameInput.value);
  els.studentNameInput.setCustomValidity(check.valid ? "" : check.message);
  if (!check.valid) {
    els.nameErrorText.textContent = check.message;
  }
  return check;
}

function syncFieldAria(el, announce = false) {
  if (!el.matches?.("input, select, textarea")) return;
  const invalid =
    el.classList.contains("user-invalid-fallback") ||
    (supportsUserInvalid && el.matches(":user-invalid"));

  if (invalid) {
    if (announce && !announcedSet.has(el)) {
      announceError(el);
      announcedSet.add(el);
    }
    el.setAttribute("aria-invalid", "true");
    linkError(el, true);
    flaggedAria.add(el);
  } else if (flaggedAria.has(el) || el.getAttribute("aria-invalid") !== "true") {
    el.setAttribute("aria-invalid", "false");
    linkError(el, false);
    if (el === announcedField) {
      clearTimeout(announceTimer);
      els.srAnnouncer.textContent = "";
      announcedField = null;
    }
    announcedSet.delete(el);
  }
}

function initFormValidationSync() {
  const input = els.studentNameInput;
  input.setAttribute("aria-invalid", "false");

  input.addEventListener("input", () => {
    input.setCustomValidity("");
    input.classList.remove("user-invalid-fallback");
    if (!supportsUserInvalid) {
      const stateMap = fallbackDirty.get(input) || { hasInteracted: false, hasBlurred: false };
      stateMap.hasInteracted = true;
      fallbackDirty.set(input, stateMap);
      if (stateMap.hasBlurred) {
        validateNameControl();
        const isValid = input.validity.valid;
        input.classList.toggle("user-invalid-fallback", !isValid);
        input.classList.toggle("user-valid-fallback", isValid);
      }
    } else {
      validateNameControl();
      input.classList.toggle("user-valid-fallback", input.validity.valid);
    }
    if (input.hasAttribute("aria-invalid")) {
      syncFieldAria(input);
    }
  });

  input.addEventListener("blur", () => {
    const check = validateNameControl();
    if (!supportsUserInvalid) {
      const stateMap = fallbackDirty.get(input) || { hasInteracted: false, hasBlurred: false };
      stateMap.hasBlurred = true;
      fallbackDirty.set(input, stateMap);
      if (stateMap.hasInteracted || input.value.length > 0) {
        const isValid = input.validity.valid;
        input.classList.toggle("user-invalid-fallback", !isValid);
        input.classList.toggle("user-valid-fallback", isValid);
      }
    } else if (input.value.length > 0) {
      input.classList.toggle("user-invalid-fallback", !check.valid);
      input.classList.toggle("user-valid-fallback", check.valid);
    }
    syncFieldAria(input, true);
  });

  input.addEventListener("invalid", () => {
    announcedSet.add(input);
    if (!supportsUserInvalid) {
      fallbackDirty.set(input, { hasInteracted: true, hasBlurred: true });
      input.classList.add("user-invalid-fallback");
      input.classList.remove("user-valid-fallback");
    }
    syncFieldAria(input);
  });
}

// --- Toast helper ---
let toastTimer = null;
function showToast(message) {
  els.toastMessage.textContent = message;
  if (typeof els.toastMessage.showPopover === "function") {
    try {
      els.toastMessage.showPopover();
    } catch {
      els.toastMessage.hidden = false;
    }
  } else {
    els.toastMessage.hidden = false;
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (typeof els.toastMessage.hidePopover === "function") {
      try {
        els.toastMessage.hidePopover();
      } catch {
        els.toastMessage.hidden = true;
      }
    } else {
      els.toastMessage.hidden = true;
    }
  }, 3200);
}

// --- Theme Toggle (follows modern-web-guidance dark-mode-toggle) ---
function getMetaColorSchemeEl() {
  return document.querySelector('meta[name="color-scheme"]');
}

function getSystemScheme() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getRenderedScheme() {
  const metaContent = getMetaColorSchemeEl()?.content;
  if (metaContent === "light" || metaContent === "dark") {
    return metaContent;
  }
  return getSystemScheme();
}

function applyColorSchemeMeta(storedValue) {
  const meta = getMetaColorSchemeEl();
  if (!meta) return;
  if (storedValue === "light" || storedValue === "dark") {
    meta.content = storedValue;
    document.documentElement.dataset.theme = storedValue;
  } else {
    meta.content = "light dark";
    delete document.documentElement.dataset.theme;
  }
  updateThemeButtonLabel();
}

function updateThemeButtonLabel() {
  const rendered = getRenderedScheme();
  const nextLabel = rendered === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";
  els.themeToggleBtn.setAttribute("aria-label", nextLabel);
  const labelSpan = els.themeToggleBtn.querySelector(".theme-label-text");
  if (labelSpan) {
    labelSpan.textContent = rendered === "dark" ? "Sáng" : "Tối";
  }
}

function initThemeController() {
  let stored = null;
  try {
    stored = localStorage.getItem("color-scheme");
  } catch {
    stored = null;
  }
  applyColorSchemeMeta(stored);

  els.themeToggleBtn.addEventListener("click", () => {
    const system = getSystemScheme();
    const currentRendered = getRenderedScheme();
    const target = currentRendered === "dark" ? "light" : "dark";
    try {
      if (target === system) {
        localStorage.removeItem("color-scheme");
        applyColorSchemeMeta(null);
      } else {
        localStorage.setItem("color-scheme", target);
        applyColorSchemeMeta(target);
      }
    } catch {
      applyColorSchemeMeta(target);
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "color-scheme") {
      applyColorSchemeMeta(e.newValue);
    }
  });

  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  media?.addEventListener("change", () => {
    updateThemeButtonLabel();
  });
}

// --- Navigation & Split-Window Helpers ---
function updateHeaderNavState(viewName) {
  const currentQuizSubject = viewName === "quiz" ? state.activeSession?.subjectId : null;
  const currentResultSubject = viewName === "result" ? state.currentResult?.subjectId : null;
  const activeWin = currentQuizSubject || currentResultSubject;

  const isHomeActive = viewName === "home";
  if (isHomeActive) {
    els.navHomeBtn.setAttribute("aria-current", "page");
  } else {
    els.navHomeBtn.removeAttribute("aria-current");
  }

  for (const subjectId of VALID_SUBJECT_IDS) {
    const subEls = els.subjects[subjectId];
    if (activeWin === subjectId) {
      subEls.navBtn.setAttribute("aria-current", "page");
    } else {
      subEls.navBtn.removeAttribute("aria-current");
    }

    const draft = getActiveSession(subjectId);
    if (draft) {
      const answeredCount = Object.keys(draft.selections || {}).length;
      subEls.navBadge.textContent = `${answeredCount}/${draft.questions.length}`;
      subEls.navBadge.hidden = false;
    } else {
      subEls.navBadge.hidden = true;
    }
  }
}

function setSplitMode(mode) {
  state.splitMode = ["both", "blockchain", "qlda"].includes(mode) ? mode : "both";
  els.splitWindowsGrid.dataset.splitMode = state.splitMode;

  els.subjects.blockchain.windowCard.hidden = state.splitMode === "qlda";
  els.subjects.qlda.windowCard.hidden = state.splitMode === "blockchain";

  const buttonMap = [
    [els.splitLayoutBothBtn, "both"],
    [els.splitLayoutBcBtn, "blockchain"],
    [els.splitLayoutQldaBtn, "qlda"],
  ];
  for (const [btn, key] of buttonMap) {
    const isActive = state.splitMode === key;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }
}

function highlightWindowCard(subjectId) {
  const safeSubject = normalizeSubjectId(subjectId);
  const targetEl = els.subjects[safeSubject]?.windowCard;
  if (!targetEl) return;

  for (const sid of VALID_SUBJECT_IDS) {
    els.subjects[sid].windowCard.classList.remove("is-highlighted");
  }
  targetEl.classList.add("is-highlighted");
  targetEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

  clearTimeout(state.highlightTimerId);
  state.highlightTimerId = setTimeout(() => {
    targetEl.classList.remove("is-highlighted");
  }, 1800);
}

function openSubjectWindow(subjectId) {
  const targetSubject = normalizeSubjectId(subjectId);
  if (state.activeSession && !els.viewQuiz.hidden) {
    saveActiveSession(state.activeSession);
    if (state.activeSession.subjectId === targetSubject) {
      return;
    }
    stopStopwatch();
  }

  const draft = getActiveSession(targetSubject);
  if (draft) {
    state.activeSession = draft;
    enterActiveQuizView();
    showToast(`Đang mở ${getSubjectMeta(targetSubject).windowLabel} (${Object.keys(draft.selections || {}).length}/${draft.questions.length} câu).`);
    return;
  }

  switchView("home", els.subjects[targetSubject].windowCard);
  if (state.splitMode !== "both" && state.splitMode !== targetSubject) {
    setSplitMode("both");
  }
  highlightWindowCard(targetSubject);
}

function applyActiveSubjectTheme(subjectId) {
  if (subjectId && VALID_SUBJECT_IDS.includes(subjectId)) {
    els.mainContent.dataset.activeSubject = subjectId;
  } else {
    delete els.mainContent.dataset.activeSubject;
  }
}

function switchView(viewName, focusTarget = null) {
  els.viewHome.hidden = viewName !== "home";
  els.viewQuiz.hidden = viewName !== "quiz";
  els.viewResult.hidden = viewName !== "result";

  if (viewName === "home") {
    applyActiveSubjectTheme(null);
    document.title = "Ôn luyện trắc nghiệm: Blockchain & Quản lý dự án";
    stopStopwatch();
    renderHomeSummaryAndHistory();
  } else if (viewName === "quiz") {
    const session = state.activeSession;
    const subjectMeta = getSubjectMeta(session?.subjectId);
    applyActiveSubjectTheme(subjectMeta.id);
    const total = session?.questions.length || 50;
    const currentNum = (session?.currentIndex || 0) + 1;
    document.title = `Câu ${currentNum}/${total} · ${subjectMeta.title}`;
  } else if (viewName === "result") {
    const res = state.currentResult;
    const subjectMeta = getSubjectMeta(res?.subjectId);
    applyActiveSubjectTheme(subjectMeta.id);
    document.title = res
      ? `Kết quả ${res.correctCount}/${res.totalQuestions} (${res.score10}/10) · ${subjectMeta.title}`
      : `Kết quả · ${subjectMeta.title}`;
    stopStopwatch();
  }

  updateHeaderNavState(viewName);

  if (focusTarget) {
    focusTarget.focus();
  }
}

// --- Home & History Rendering ---
function renderSubjectWindowSummary(subjectId, allHistory) {
  const safeId = normalizeSubjectId(subjectId);
  const subEls = els.subjects[safeId];
  const meta = getSubjectMeta(safeId);
  const bankTotal = state.banks[safeId]?.length || meta.defaultBankSize;
  const subHistory = allHistory.filter((item) => item.subjectId === safeId);
  const summary = computeHistorySummary(subHistory);

  subEls.bankCountPill.textContent = `${bankTotal} câu gốc`;
  subEls.statAttempts.textContent = String(summary.totalAttempts);
  subEls.statBest.textContent = summary.bestScore10.toFixed(1);
  subEls.statAvg.textContent = summary.averageScore10.toFixed(1);
  subEls.statMastered.textContent = `${summary.masteredCount}/${bankTotal}`;

  const wrongIds = getRecentWrongQuestionIds(safeId);
  subEls.wrongBadge.textContent = `${wrongIds.length} câu`;
  subEls.modeWrongRadio.disabled = wrongIds.length === 0;
  if (wrongIds.length === 0 && subEls.modeWrongRadio.checked) {
    subEls.modeDefaultRadio.checked = true;
  }

  const draft = getActiveSession(safeId);
  if (draft) {
    const answeredCount = Object.keys(draft.selections || {}).length;
    subEls.resumeMeta.textContent = `${draft.studentName} · ${getModeLabel(draft.mode, safeId)} · Đã chọn ${answeredCount}/${draft.questions.length} câu (${formatDuration(draft.elapsedSec || 0)})`;
    subEls.resumeBanner.hidden = false;
  } else {
    subEls.resumeBanner.hidden = true;
  }
}

function renderHomeSummaryAndHistory() {
  const allHistory = getHistory();
  for (const subjectId of VALID_SUBJECT_IDS) {
    renderSubjectWindowSummary(subjectId, allHistory);
  }
  updateHeaderNavState("home");
  renderHistoryTable(allHistory);
}

function getScoreTierClass(score10) {
  if (score10 >= 8) return "good";
  if (score10 >= 5) return "mid";
  return "low";
}

function renderHistoryTable(allHistory = getHistory()) {
  const subjectScoped =
    state.historySubjectFilter === "all"
      ? allHistory
      : allHistory.filter((item) => item.subjectId === state.historySubjectFilter);

  const query = state.historyFilter.trim().toLowerCase();
  const filtered = query
    ? subjectScoped.filter((item) => item.studentName.toLowerCase().includes(query))
    : subjectScoped;

  els.clearHistoryBtn.disabled = subjectScoped.length === 0;
  els.exportHistoryBtn.disabled = allHistory.length === 0;

  if (subjectScoped.length === 0) {
    els.historyEmpty.hidden = false;
    els.historyEmpty.querySelector("p").textContent =
      state.historySubjectFilter === "all"
        ? "Chưa có lượt làm bài nào được lưu. Hãy nhập họ tên ở trên và bắt đầu ở một trong hai cửa sổ!"
        : `Chưa có lượt làm nào cho môn ${getSubjectMeta(state.historySubjectFilter).title}.`;
    els.historyTableRegion.hidden = true;
    els.historyTbody.replaceChildren();
    return;
  }

  if (filtered.length === 0) {
    els.historyEmpty.hidden = false;
    els.historyEmpty.querySelector("p").textContent = `Không tìm thấy lượt làm nào khớp với tên "${state.historyFilter.trim()}".`;
    els.historyTableRegion.hidden = true;
    els.historyTbody.replaceChildren();
    return;
  }

  els.historyEmpty.hidden = true;
  els.historyTableRegion.hidden = false;

  const fragment = document.createDocumentFragment();
  for (const attempt of filtered) {
    const safeSubject = normalizeSubjectId(attempt.subjectId);
    const subjectMeta = getSubjectMeta(safeSubject);

    const tr = document.createElement("tr");

    const nameTh = document.createElement("th");
    nameTh.scope = "row";
    nameTh.textContent = attempt.studentName;
    tr.appendChild(nameTh);

    const subjTd = document.createElement("td");
    const subjBadge = document.createElement("span");
    subjBadge.className = `subject-badge subject-badge--${safeSubject}`;
    subjBadge.textContent = subjectMeta.shortName;
    subjTd.appendChild(subjBadge);
    tr.appendChild(subjTd);

    const dateTd = document.createElement("td");
    dateTd.textContent = formatDateTimeVi(attempt.completedAt);
    tr.appendChild(dateTd);

    const modeTd = document.createElement("td");
    modeTd.textContent = getModeLabel(attempt.mode, safeSubject);
    tr.appendChild(modeTd);

    const correctTd = document.createElement("td");
    correctTd.textContent = `${attempt.correctCount}/${attempt.totalQuestions} (${attempt.percent}%)`;
    tr.appendChild(correctTd);

    const scoreTd = document.createElement("td");
    const pill = document.createElement("span");
    const tier = getScoreTierClass(attempt.score10);
    pill.className = `score-pill ${tier}`;
    pill.textContent = `${Number(attempt.score10).toFixed(1)} / 10`;
    scoreTd.appendChild(pill);
    tr.appendChild(scoreTd);

    const durTd = document.createElement("td");
    durTd.textContent = formatDuration(attempt.durationSec);
    tr.appendChild(durTd);

    const actionTd = document.createElement("td");
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "row-actions";

    const reviewBtn = document.createElement("button");
    reviewBtn.type = "button";
    reviewBtn.className = "btn btn-secondary btn-sm";
    reviewBtn.textContent = "Xem lại";
    reviewBtn.setAttribute(
      "aria-label",
      `Xem lại bài ${subjectMeta.title} của ${attempt.studentName} lúc ${formatDateTimeVi(attempt.completedAt)}`
    );
    reviewBtn.addEventListener("click", () => {
      openResultView(attempt);
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger-outline btn-sm";
    deleteBtn.textContent = "Xóa";
    deleteBtn.setAttribute(
      "aria-label",
      `Xóa lượt làm ${subjectMeta.title} của ${attempt.studentName} lúc ${formatDateTimeVi(attempt.completedAt)}`
    );
    deleteBtn.addEventListener("click", () => {
      requestClearHistory({
        type: "one",
        id: attempt.id,
        label: `lượt làm ${subjectMeta.title} của "${attempt.studentName}" (${attempt.correctCount}/${attempt.totalQuestions} câu)`,
      });
    });

    actionsDiv.append(reviewBtn, deleteBtn);
    actionTd.appendChild(actionsDiv);
    tr.appendChild(actionTd);

    fragment.appendChild(tr);
  }

  els.historyTbody.replaceChildren(fragment);
}

// --- Quiz Execution ---
function startNewQuiz({ subjectId = DEFAULT_SUBJECT_ID, studentName, mode, shuffleOptions, instantFeedback, explicitIds = null }) {
  const safeSubject = normalizeSubjectId(subjectId);
  const bank = state.banks[safeSubject] || [];
  const meta = getSubjectMeta(safeSubject);

  if (bank.length === 0) {
    showToast(`Chưa tải xong bộ câu hỏi ${meta.title}, vui lòng thử lại.`);
    return;
  }

  let questions;
  if (Array.isArray(explicitIds) && explicitIds.length > 0) {
    questions = buildSessionQuestions(bank, {
      mode: "wrong-only",
      wrongIds: explicitIds,
      shuffleOptions,
    });
  } else {
    const wrongIds = mode === "wrong-only" ? getRecentWrongQuestionIds(safeSubject) : [];
    questions = buildSessionQuestions(bank, {
      mode,
      wrongIds,
      shuffleOptions,
    });
  }

  const session = {
    id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `quiz-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    subjectId: safeSubject,
    studentName,
    mode,
    shuffleOptions,
    instantFeedback,
    startedAt: new Date().toISOString(),
    elapsedSec: 0,
    currentIndex: 0,
    layoutMode: "single",
    selections: {},
    flaggedIds: [],
    questions,
  };

  saveLastStudentName(studentName);
  state.activeSession = session;
  saveActiveSession(session, safeSubject);
  enterActiveQuizView();
}

function setStudentBadge(name) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  const head = document.createElementNS(svgNS, "circle");
  head.setAttribute("cx", "12");
  head.setAttribute("cy", "8");
  head.setAttribute("r", "4");

  const shoulders = document.createElementNS(svgNS, "path");
  shoulders.setAttribute("d", "M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6");

  svg.append(head, shoulders);
  els.quizStudentBadge.replaceChildren(svg, document.createTextNode(name));
}

function enterActiveQuizView() {
  const session = state.activeSession;
  if (!session) return;

  const safeSubject = normalizeSubjectId(session.subjectId);
  session.subjectId = safeSubject;
  const meta = getSubjectMeta(safeSubject);
  const otherMeta = getSubjectMeta(getOtherSubjectId(safeSubject));

  els.quizHeading.textContent = `Đang làm bài · ${meta.title}`;
  els.quizSubjectBadge.textContent = meta.windowLabel;
  els.quizSwitchSubjectBtn.textContent = `Chuyển sang ${otherMeta.windowLabel}`;
  els.quizSwitchSubjectBtn.dataset.targetSubject = otherMeta.id;

  setStudentBadge(session.studentName);
  els.quizModeBadge.textContent = getModeLabel(session.mode, safeSubject);
  els.quizElapsed.textContent = formatDuration(session.elapsedSec);

  const isAllMode = session.layoutMode === "all";
  els.toggleLayoutBtn.setAttribute("aria-pressed", String(isAllMode));
  els.toggleLayoutBtn.textContent = isAllMode ? "Xem từng câu" : "Xem tất cả câu";
  els.quizSinglePane.hidden = isAllMode;
  els.quizAllPane.hidden = !isAllMode;

  updateQuizProgress();
  renderQuestionGrid();

  if (isAllMode) {
    renderAllQuestionsList();
  } else {
    renderSingleQuestion();
  }

  switchView("quiz", els.quizHeading);
  startStopwatch();
}

function startStopwatch() {
  stopStopwatch();
  state.timerId = setInterval(() => {
    if (!state.activeSession) return;
    state.activeSession.elapsedSec += 1;
    els.quizElapsed.textContent = formatDuration(state.activeSession.elapsedSec);
    if (state.activeSession.elapsedSec % 5 === 0) {
      saveActiveSession(state.activeSession);
    }
  }, 1000);
}

function stopStopwatch() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateQuizProgress() {
  const session = state.activeSession;
  if (!session) return;
  const total = session.questions.length;
  const answered = Object.keys(session.selections).length;
  els.quizAnsweredText.textContent = `Đã trả lời ${answered}/${total}`;
  els.quizProgressBar.max = total;
  els.quizProgressBar.value = answered;
  els.navSummaryCount.textContent = `${answered}/${total}`;

  const subEls = els.subjects[normalizeSubjectId(session.subjectId)];
  if (subEls) {
    subEls.navBadge.textContent = `${answered}/${total}`;
    subEls.navBadge.hidden = false;
  }
}

function renderQuestionGrid() {
  const session = state.activeSession;
  if (!session) return;

  const flaggedSet = new Set(session.flaggedIds);
  const frag = document.createDocumentFragment();
  const meta = getSubjectMeta(session.subjectId);

  session.questions.forEach((q, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-q-btn";
    const chosen = session.selections[q.id];
    const isFlagged = flaggedSet.has(q.id);
    const isCurrent = idx === session.currentIndex;

    if (chosen) btn.classList.add("answered");
    if (isFlagged) btn.classList.add("flagged");
    if (isCurrent) btn.classList.add("current");

    btn.textContent = String(idx + 1);
    const statusParts = [`Câu ${idx + 1}`];
    statusParts.push(chosen ? `đã chọn ${chosen}` : "chưa trả lời");
    if (isFlagged) statusParts.push("đã đánh dấu xem lại");
    btn.setAttribute("aria-label", statusParts.join(", "));
    if (isCurrent) btn.setAttribute("aria-current", "step");

    btn.addEventListener("click", () => {
      if (session.layoutMode === "all") {
        const cardEl = document.getElementById(`all-q-card-${session.subjectId}-${q.id}`);
        cardEl?.scrollIntoView({ behavior: "smooth", block: "start" });
        session.currentIndex = idx;
        renderQuestionGrid();
      } else {
        session.currentIndex = idx;
        saveActiveSession(session);
        renderSingleQuestion();
        renderQuestionGrid();
        document.title = `Câu ${idx + 1}/${session.questions.length} · ${meta.title}`;
      }
    });

    frag.appendChild(btn);
  });

  els.questionGrid.replaceChildren(frag);
}

function createOptionNode(sessionSubjectId, q, letter, chosen, showInstant, onChoose) {
  const wrapper = document.createElement("div");
  wrapper.className = "option-item";

  if (showInstant && chosen) {
    if (letter === q.correctAnswer) {
      wrapper.classList.add("is-correct");
    } else if (letter === chosen) {
      wrapper.classList.add("is-wrong");
    }
  }

  const inputId = `q-${sessionSubjectId}-${q.id}-opt-${letter}`;
  const input = document.createElement("input");
  input.type = "radio";
  input.id = inputId;
  input.name = `question-${sessionSubjectId}-${q.id}`;
  input.value = letter;
  input.checked = chosen === letter;
  input.addEventListener("change", () => onChoose(letter));

  const label = document.createElement("label");
  label.setAttribute("for", inputId);

  const letterSpan = document.createElement("span");
  letterSpan.className = "option-letter";
  letterSpan.textContent = `${letter}.`;

  const textSpan = document.createElement("span");
  textSpan.textContent = q.options[letter];

  label.append(letterSpan, textSpan);
  wrapper.append(input, label);
  return wrapper;
}

function renderInstantFeedback(boxEl, statusEl, expEl, q, chosen) {
  if (!state.activeSession?.instantFeedback || !chosen) {
    boxEl.hidden = true;
    boxEl.classList.remove("correct", "wrong");
    return;
  }

  const isCorrect = chosen === q.correctAnswer;
  boxEl.hidden = false;
  boxEl.classList.toggle("correct", isCorrect);
  boxEl.classList.toggle("wrong", !isCorrect);
  statusEl.textContent = isCorrect
    ? `✓ Chính xác! Đáp án đúng là ${q.correctAnswer}.`
    : `✕ Chưa đúng. Đáp án đúng là ${q.correctAnswer} (bạn chọn ${chosen}).`;
  expEl.textContent = q.explanation || "";
}

function renderSingleQuestion() {
  const session = state.activeSession;
  if (!session) return;

  const safeSubject = normalizeSubjectId(session.subjectId);
  const q = session.questions[session.currentIndex];
  const total = session.questions.length;
  const chosen = session.selections[q.id] || null;
  const isFlagged = session.flaggedIds.includes(q.id);

  els.qIndexBadge.textContent = `Câu ${session.currentIndex + 1} / ${total}`;
  els.qOriginBadge.textContent = `Mã gốc #${q.id}`;
  els.qTopicBadge.textContent = q.topic;
  els.flagQuestionBtn.setAttribute("aria-pressed", String(isFlagged));
  els.qPromptText.textContent = q.question;

  const frag = document.createDocumentFragment();
  OPTION_LETTERS.forEach((letter) => {
    frag.appendChild(
      createOptionNode(safeSubject, q, letter, chosen, session.instantFeedback, (selectedLetter) => {
        session.selections[q.id] = selectedLetter;
        saveActiveSession(session);
        updateQuizProgress();
        renderQuestionGrid();
        if (session.instantFeedback) {
          renderSingleQuestion();
        }
      })
    );
  });
  els.qOptionsList.replaceChildren(frag);

  renderInstantFeedback(
    els.instantFeedbackBox,
    els.instantFeedbackStatus,
    els.instantFeedbackExplanation,
    q,
    chosen
  );

  els.prevQuestionBtn.disabled = session.currentIndex === 0;
  els.clearChoiceBtn.disabled = !chosen;
  const isLast = session.currentIndex === total - 1;
  els.nextQuestionBtn.textContent = isLast ? "Hoàn thành & Nộp bài" : "Câu tiếp theo →";
}

function renderAllQuestionsList() {
  const session = state.activeSession;
  if (!session) return;

  const safeSubject = normalizeSubjectId(session.subjectId);
  const frag = document.createDocumentFragment();
  const total = session.questions.length;

  session.questions.forEach((q, idx) => {
    const card = document.createElement("article");
    card.className = "card question-card";
    card.id = `all-q-card-${safeSubject}-${q.id}`;

    const metaRow = document.createElement("div");
    metaRow.className = "question-meta-row";

    const badges = document.createElement("div");
    badges.className = "question-badges";

    const idxBadge = document.createElement("span");
    idxBadge.className = "q-index-badge";
    idxBadge.textContent = `Câu ${idx + 1} / ${total}`;

    const originBadge = document.createElement("span");
    originBadge.className = "q-origin-badge";
    originBadge.textContent = `Mã gốc #${q.id}`;

    const topicBadge = document.createElement("span");
    topicBadge.className = "q-topic-badge";
    topicBadge.textContent = q.topic;

    badges.append(idxBadge, originBadge, topicBadge);

    const flagBtn = document.createElement("button");
    flagBtn.type = "button";
    flagBtn.className = "btn btn-ghost btn-sm";
    flagBtn.setAttribute("aria-pressed", String(session.flaggedIds.includes(q.id)));
    flagBtn.textContent = "⚑ Đánh dấu xem lại";
    flagBtn.addEventListener("click", () => {
      toggleFlagQuestion(q.id);
      flagBtn.setAttribute("aria-pressed", String(session.flaggedIds.includes(q.id)));
      renderQuestionGrid();
    });

    metaRow.append(badges, flagBtn);
    card.appendChild(metaRow);

    const fieldset = document.createElement("fieldset");
    fieldset.className = "question-options-fieldset";

    const legend = document.createElement("legend");
    legend.className = "question-prompt";
    legend.textContent = q.question;
    fieldset.appendChild(legend);

    const optList = document.createElement("div");
    optList.className = "options-list";

    const fbBox = document.createElement("div");
    fbBox.className = "feedback-box";
    const fbStatus = document.createElement("div");
    fbStatus.className = "feedback-status";
    const fbExp = document.createElement("p");
    fbExp.className = "feedback-explanation";
    fbBox.append(fbStatus, fbExp);

    const chosen = session.selections[q.id] || null;
    OPTION_LETTERS.forEach((letter) => {
      optList.appendChild(
        createOptionNode(safeSubject, q, letter, chosen, session.instantFeedback, (selectedLetter) => {
          session.selections[q.id] = selectedLetter;
          session.currentIndex = idx;
          saveActiveSession(session);
          updateQuizProgress();
          renderQuestionGrid();
          if (session.instantFeedback) {
            renderAllQuestionsList();
          }
        })
      );
    });

    fieldset.appendChild(optList);
    card.appendChild(fieldset);
    renderInstantFeedback(fbBox, fbStatus, fbExp, q, chosen);
    card.appendChild(fbBox);

    frag.appendChild(card);
  });

  els.quizAllPane.replaceChildren(frag);
}

function toggleFlagQuestion(questionId) {
  const session = state.activeSession;
  if (!session) return;
  const set = new Set(session.flaggedIds);
  if (set.has(questionId)) set.delete(questionId);
  else set.add(questionId);
  session.flaggedIds = Array.from(set);
  saveActiveSession(session);
}

function attemptSubmitQuiz() {
  const session = state.activeSession;
  if (!session) return;

  const answeredCount = Object.keys(session.selections).length;
  const remaining = session.questions.length - answeredCount;
  if (remaining > 0) {
    els.submitDialogMessage.textContent = `Bạn đã trả lời ${answeredCount}/${session.questions.length} câu (còn ${remaining} câu chưa chọn đáp án). Bạn có chắc chắn muốn nộp bài ngay không?`;
    els.dialogSubmitConfirm.showModal();
    return;
  }

  finalizeQuizSubmission();
}

function finalizeQuizSubmission() {
  const session = state.activeSession;
  if (!session) return;

  const safeSubject = normalizeSubjectId(session.subjectId);
  stopStopwatch();
  const graded = gradeAttempt(session.questions, session.selections);
  const completedAt = new Date().toISOString();

  const attemptRecord = {
    id: session.id,
    subjectId: safeSubject,
    studentName: session.studentName,
    mode: session.mode,
    shuffleOptions: Boolean(session.shuffleOptions),
    startedAt: session.startedAt,
    completedAt,
    durationSec: session.elapsedSec,
    totalQuestions: graded.totalQuestions,
    correctCount: graded.correctCount,
    wrongCount: graded.wrongCount,
    unansweredCount: graded.unansweredCount,
    score10: graded.score10,
    percent: graded.percent,
    topicStats: graded.topicStats,
    reviewItems: graded.reviewItems,
  };

  saveAttemptToHistory(attemptRecord);
  clearActiveSession(safeSubject);
  state.activeSession = null;

  openResultView(attemptRecord);
  showToast(
    `Đã lưu kết quả ${getSubjectMeta(safeSubject).title}: ${attemptRecord.correctCount}/${attemptRecord.totalQuestions} câu (${attemptRecord.score10.toFixed(1)}/10).`
  );
}

// --- Result & Review Rendering ---
function openResultView(attempt) {
  const safeSubject = normalizeSubjectId(attempt.subjectId);
  const normalizedAttempt = { ...attempt, subjectId: safeSubject };
  const meta = getSubjectMeta(safeSubject);

  state.currentResult = normalizedAttempt;
  state.reviewFilter = "all";

  els.resultModeLabel.textContent = `${meta.title} · ${getModeLabel(normalizedAttempt.mode, safeSubject)}`;
  els.resultStudentMeta.textContent = `Người làm: ${normalizedAttempt.studentName} · Nộp lúc ${formatDateTimeVi(normalizedAttempt.completedAt)}`;
  els.resultScore10.textContent = `${Number(normalizedAttempt.score10).toFixed(1)} / 10`;
  els.resultScoreFraction.textContent = `${normalizedAttempt.correctCount} / ${normalizedAttempt.totalQuestions} câu đúng (${normalizedAttempt.percent}%)`;

  els.resultScoreBox.classList.remove("good", "mid", "low");
  els.resultScoreBox.classList.add(getScoreTierClass(normalizedAttempt.score10));

  els.resCorrectCount.textContent = String(normalizedAttempt.correctCount);
  els.resWrongCount.textContent = String(normalizedAttempt.wrongCount);
  els.resBlankCount.textContent = String(normalizedAttempt.unansweredCount);
  els.resDuration.textContent = formatDuration(normalizedAttempt.durationSec);

  const missedCount = normalizedAttempt.wrongCount + normalizedAttempt.unansweredCount;
  els.retryWrongBtn.hidden = missedCount === 0;
  els.retryWrongBtn.textContent = `Ôn lại ${missedCount} câu chưa đúng`;
  els.retakeRandomBtn.textContent = `Làm đề mới ${meta.shortName} (50 câu ngẫu nhiên)`;

  renderTopicBreakdown(normalizedAttempt.topicStats || []);

  els.fltAllCount.textContent = String(normalizedAttempt.totalQuestions);
  els.fltWrongCount.textContent = String(normalizedAttempt.wrongCount);
  els.fltBlankCount.textContent = String(normalizedAttempt.unansweredCount);
  els.fltCorrectCount.textContent = String(normalizedAttempt.correctCount);

  els.filterButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === "all");
  });

  renderReviewList();
  switchView("result", els.resultHeading);
}

function renderTopicBreakdown(topicStats) {
  const frag = document.createDocumentFragment();
  topicStats.forEach((t) => {
    const item = document.createElement("div");
    item.className = "topic-item";

    const top = document.createElement("div");
    top.className = "topic-row-top";

    const name = document.createElement("span");
    name.textContent = t.topic;

    const score = document.createElement("span");
    score.textContent = `${t.correct}/${t.total} (${t.percent}%)`;

    top.append(name, score);

    const meter = document.createElement("progress");
    meter.className = "topic-meter";
    meter.max = t.total || 1;
    meter.value = t.correct;
    meter.setAttribute("aria-label", `${t.topic}: ${t.correct} trên ${t.total} câu đúng`);

    item.append(top, meter);
    frag.appendChild(item);
  });
  els.topicBreakdownList.replaceChildren(frag);
}

function renderReviewList() {
  const attempt = state.currentResult;
  if (!attempt || !Array.isArray(attempt.reviewItems)) return;

  const filter = state.reviewFilter;
  const items = attempt.reviewItems.filter((item) => {
    if (filter === "wrong") return item.isAnswered && !item.isCorrect;
    if (filter === "unanswered") return !item.isAnswered;
    if (filter === "correct") return item.isCorrect;
    return true;
  });

  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "Không có câu hỏi nào thuộc nhóm lọc này.";
    els.reviewList.replaceChildren(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  items.forEach((item) => {
    const statusKey = !item.isAnswered ? "unanswered" : item.isCorrect ? "correct" : "wrong";
    const card = document.createElement("article");
    card.className = `review-item ${statusKey}`;

    const head = document.createElement("div");
    head.className = "review-item-head";

    const badges = document.createElement("div");
    badges.className = "question-badges";

    const idxSpan = document.createElement("span");
    idxSpan.className = "q-index-badge";
    idxSpan.textContent = `Câu ${item.index}`;

    const origSpan = document.createElement("span");
    origSpan.className = "q-origin-badge";
    origSpan.textContent = `Mã gốc #${item.id}`;

    const topicSpan = document.createElement("span");
    topicSpan.className = "q-topic-badge";
    topicSpan.textContent = item.topic;

    badges.append(idxSpan, origSpan, topicSpan);

    const statusTag = document.createElement("span");
    statusTag.className = `status-tag ${statusKey}`;
    if (statusKey === "correct") {
      statusTag.textContent = "✓ Trả lời đúng";
    } else if (statusKey === "wrong") {
      statusTag.textContent = `✕ Sai (chọn ${item.chosenAnswer}, đúng ${item.correctAnswer})`;
    } else {
      statusTag.textContent = `○ Bỏ trống (đáp án đúng ${item.correctAnswer})`;
    }

    head.append(badges, statusTag);
    card.appendChild(head);

    const prompt = document.createElement("p");
    prompt.className = "review-question-text";
    prompt.textContent = item.question;
    card.appendChild(prompt);

    const ul = document.createElement("ul");
    ul.className = "review-options";
    OPTION_LETTERS.forEach((letter) => {
      const li = document.createElement("li");
      li.className = "review-option";

      const isRight = letter === item.correctAnswer;
      const isUserPick = letter === item.chosenAnswer;
      if (isRight) li.classList.add("opt-correct");
      else if (isUserPick) li.classList.add("opt-wrong");

      const contentSpan = document.createElement("span");
      contentSpan.textContent = `${letter}. ${item.options[letter]}`;
      li.appendChild(contentSpan);

      if (isRight || isUserPick) {
        const marker = document.createElement("span");
        marker.className = "review-opt-marker";
        if (isRight && isUserPick) marker.textContent = "✓ Bạn chọn (Đúng)";
        else if (isRight) marker.textContent = "✓ Đáp án đúng";
        else marker.textContent = "✕ Bạn đã chọn";
        li.appendChild(marker);
      }

      ul.appendChild(li);
    });
    card.appendChild(ul);

    if (item.explanation) {
      const exp = document.createElement("p");
      exp.className = "review-explanation";
      const strong = document.createElement("strong");
      strong.textContent = "Giải thích: ";
      exp.append(strong, document.createTextNode(item.explanation));
      card.appendChild(exp);
    }

    frag.appendChild(card);
  });

  els.reviewList.replaceChildren(frag);
}

// --- Dialogs ---
function requestClearHistory(target) {
  state.pendingClearTarget = target;
  if (target.type === "all") {
    els.clearDialogMessage.textContent =
      "Bạn có chắc muốn xóa toàn bộ lịch sử làm bài của cả hai môn trên trình duyệt này không? Hành động này không thể hoàn tác.";
  } else if (target.type === "subject") {
    const title = getSubjectMeta(target.subjectId).title;
    els.clearDialogMessage.textContent = `Bạn có chắc muốn xóa toàn bộ lịch sử môn ${title} khỏi trình duyệt không? Hành động này không thể hoàn tác.`;
  } else {
    els.clearDialogMessage.textContent = `Bạn có chắc muốn xóa ${target.label} khỏi lịch sử không?`;
  }
  els.dialogClearConfirm.showModal();
}

function initDialogs() {
  els.dialogSubmitConfirm.addEventListener("close", () => {
    const val = els.dialogSubmitConfirm.returnValue;
    els.dialogSubmitConfirm.returnValue = "";
    if (val === "confirm") {
      finalizeQuizSubmission();
    }
  });

  els.dialogExitConfirm.addEventListener("close", () => {
    const val = els.dialogExitConfirm.returnValue;
    els.dialogExitConfirm.returnValue = "";
    const subjectId = state.activeSession?.subjectId || DEFAULT_SUBJECT_ID;
    if (val === "pause") {
      if (state.activeSession) {
        saveActiveSession(state.activeSession, subjectId);
      }
      switchView("home", els.homeHeading);
      showToast(`Đã lưu bản nháp ${getSubjectMeta(subjectId).shortName}.`);
    } else if (val === "discard") {
      clearActiveSession(subjectId);
      state.activeSession = null;
      switchView("home", els.homeHeading);
      showToast(`Đã hủy bài làm dở (${getSubjectMeta(subjectId).shortName}).`);
    }
  });

  els.dialogClearConfirm.addEventListener("close", () => {
    const val = els.dialogClearConfirm.returnValue;
    els.dialogClearConfirm.returnValue = "";
    const target = state.pendingClearTarget;
    state.pendingClearTarget = null;
    if (val === "confirm" && target) {
      if (target.type === "all") {
        clearAllHistory();
        showToast("Đã xóa toàn bộ lịch sử làm bài.");
      } else if (target.type === "subject") {
        clearAllHistory(target.subjectId);
        showToast(`Đã xóa lịch sử môn ${getSubjectMeta(target.subjectId).title}.`);
      } else if (target.type === "one") {
        deleteAttemptById(target.id);
        showToast("Đã xóa lượt làm bài khỏi lịch sử.");
      }
      renderHomeSummaryAndHistory();
    }
  });
}

// --- Subject Window Binding ---
function bindSubjectWindowEvents(subjectId) {
  const subEls = els.subjects[subjectId];
  const meta = getSubjectMeta(subjectId);

  subEls.navBtn.addEventListener("click", () => {
    openSubjectWindow(subjectId);
  });

  subEls.resumeBtn.addEventListener("click", () => {
    const draft = getActiveSession(subjectId);
    if (!draft) {
      renderHomeSummaryAndHistory();
      return;
    }
    state.activeSession = draft;
    enterActiveQuizView();
  });

  subEls.discardBtn.addEventListener("click", () => {
    clearActiveSession(subjectId);
    if (state.activeSession?.subjectId === subjectId) {
      state.activeSession = null;
    }
    renderHomeSummaryAndHistory();
    showToast(`Đã xóa bài làm dở (${meta.shortName}).`);
  });

  subEls.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const check = validateNameControl();
    if (!check.valid) {
      els.studentNameInput.classList.add("user-invalid-fallback");
      els.studentNameInput.classList.remove("user-valid-fallback");
      syncFieldAria(els.studentNameInput, true);
      els.studentNameInput.scrollIntoView({ behavior: "smooth", block: "center" });
      els.studentNameInput.focus();
      return;
    }

    const formData = new FormData(subEls.form);
    const mode = String(formData.get("quizMode") || "random-50");
    const shuffleOptions = formData.get("shuffleOptions") === "on";
    const instantFeedback = formData.get("instantFeedback") === "on";

    startNewQuiz({
      subjectId,
      studentName: check.normalized,
      mode,
      shuffleOptions,
      instantFeedback,
    });
  });
}

// --- Event Wiring ---
function bindEvents() {
  els.studentProfileForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const check = validateNameControl();
    if (!check.valid) {
      els.studentNameInput.classList.add("user-invalid-fallback");
      syncFieldAria(els.studentNameInput, true);
    } else {
      saveLastStudentName(check.normalized);
      showToast(`Đã lưu tên "${check.normalized}" cho cả hai cửa sổ.`);
    }
  });

  els.splitLayoutBothBtn.addEventListener("click", () => setSplitMode("both"));
  els.splitLayoutBcBtn.addEventListener("click", () => setSplitMode("blockchain"));
  els.splitLayoutQldaBtn.addEventListener("click", () => setSplitMode("qlda"));

  for (const subjectId of VALID_SUBJECT_IDS) {
    bindSubjectWindowEvents(subjectId);
  }

  els.navHomeBtn.addEventListener("click", () => {
    if (state.activeSession && !els.viewQuiz.hidden) {
      saveActiveSession(state.activeSession);
      stopStopwatch();
    }
    setSplitMode("both");
    switchView("home", els.homeHeading);
  });

  els.navHistoryBtn.addEventListener("click", () => {
    if (state.activeSession && !els.viewQuiz.hidden) {
      saveActiveSession(state.activeSession);
      stopStopwatch();
    }
    switchView("home");
    els.historySection.scrollIntoView({ behavior: "smooth", block: "start" });
    els.historyFilterInput.focus({ preventScroll: true });
  });

  els.quizSwitchSubjectBtn.addEventListener("click", () => {
    const targetSubject = els.quizSwitchSubjectBtn.dataset.targetSubject || getOtherSubjectId(state.activeSession?.subjectId);
    openSubjectWindow(targetSubject);
  });

  els.historySubjectBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.historySubjectFilter = btn.dataset.subjectFilter || "all";
      els.historySubjectBtns.forEach((b) => b.classList.toggle("active", b === btn));
      renderHistoryTable();
    });
  });

  els.historySearchForm.addEventListener("submit", (e) => e.preventDefault());
  els.historyFilterInput.addEventListener("input", () => {
    state.historyFilter = els.historyFilterInput.value;
    renderHistoryTable();
  });

  els.exportHistoryBtn.addEventListener("click", () => {
    const history = getHistory();
    if (history.length === 0) return;
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lich-su-trac-nghiem-blockchain-qlda-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Đã tải xuống file JSON lịch sử.");
  });

  els.importHistoryBtn.addEventListener("click", () => {
    els.importFileInput.click();
  });

  els.importFileInput.addEventListener("change", async () => {
    const file = els.importFileInput.files?.[0];
    els.importFileInput.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = importHistoryPayload(parsed);
      if (!res.ok) {
        showToast(res.error || "Không thể nhập file lịch sử.");
        return;
      }
      renderHomeSummaryAndHistory();
      showToast(`Đã nhập lịch sử thành công (${res.importedCount} lượt mới).`);
    } catch {
      showToast("File JSON không hợp lệ hoặc bị lỗi.");
    }
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    if (state.historySubjectFilter === "all") {
      requestClearHistory({ type: "all" });
    } else {
      requestClearHistory({ type: "subject", subjectId: state.historySubjectFilter });
    }
  });

  // Quiz controls
  els.flagQuestionBtn.addEventListener("click", () => {
    const session = state.activeSession;
    if (!session) return;
    const q = session.questions[session.currentIndex];
    toggleFlagQuestion(q.id);
    els.flagQuestionBtn.setAttribute("aria-pressed", String(session.flaggedIds.includes(q.id)));
    renderQuestionGrid();
  });

  els.clearChoiceBtn.addEventListener("click", () => {
    const session = state.activeSession;
    if (!session) return;
    const q = session.questions[session.currentIndex];
    delete session.selections[q.id];
    saveActiveSession(session);
    updateQuizProgress();
    renderSingleQuestion();
    renderQuestionGrid();
  });

  els.prevQuestionBtn.addEventListener("click", () => {
    const session = state.activeSession;
    if (!session || session.currentIndex <= 0) return;
    session.currentIndex -= 1;
    saveActiveSession(session);
    renderSingleQuestion();
    renderQuestionGrid();
    document.title = `Câu ${session.currentIndex + 1}/${session.questions.length} · ${getSubjectMeta(session.subjectId).title}`;
  });

  els.nextQuestionBtn.addEventListener("click", () => {
    const session = state.activeSession;
    if (!session) return;
    if (session.currentIndex < session.questions.length - 1) {
      session.currentIndex += 1;
      saveActiveSession(session);
      renderSingleQuestion();
      renderQuestionGrid();
      document.title = `Câu ${session.currentIndex + 1}/${session.questions.length} · ${getSubjectMeta(session.subjectId).title}`;
    } else {
      attemptSubmitQuiz();
    }
  });

  els.toggleLayoutBtn.addEventListener("click", () => {
    const session = state.activeSession;
    if (!session) return;
    session.layoutMode = session.layoutMode === "all" ? "single" : "all";
    saveActiveSession(session);
    const isAllMode = session.layoutMode === "all";
    els.toggleLayoutBtn.setAttribute("aria-pressed", String(isAllMode));
    els.toggleLayoutBtn.textContent = isAllMode ? "Xem từng câu" : "Xem tất cả câu";
    els.quizSinglePane.hidden = isAllMode;
    els.quizAllPane.hidden = !isAllMode;
    if (isAllMode) {
      renderAllQuestionsList();
    } else {
      els.quizAllPane.replaceChildren();
      renderSingleQuestion();
    }
  });

  els.quizExitBtn.addEventListener("click", () => {
    els.dialogExitConfirm.showModal();
  });

  els.quizSubmitBtn.addEventListener("click", attemptSubmitQuiz);
  els.sidebarSubmitBtn.addEventListener("click", attemptSubmitQuiz);

  // Result controls
  els.retakeRandomBtn.addEventListener("click", () => {
    const res = state.currentResult;
    const subjectId = normalizeSubjectId(res?.subjectId);
    const subEls = els.subjects[subjectId];
    const name = res?.studentName || getLastStudentName();
    const check = validateStudentName(name);
    if (!check.valid) {
      switchView("home", els.studentNameInput);
      return;
    }
    startNewQuiz({
      subjectId,
      studentName: check.normalized,
      mode: "random-50",
      shuffleOptions: subEls.shuffleInput.checked,
      instantFeedback: subEls.instantInput.checked,
    });
  });

  els.retryWrongBtn.addEventListener("click", () => {
    const res = state.currentResult;
    if (!res) return;
    const subjectId = normalizeSubjectId(res.subjectId);
    const subEls = els.subjects[subjectId];
    const missedIds = (res.reviewItems || [])
      .filter((item) => !item.isCorrect)
      .map((item) => item.id);
    if (missedIds.length === 0) return;

    startNewQuiz({
      subjectId,
      studentName: res.studentName,
      mode: "wrong-only",
      shuffleOptions: subEls.shuffleInput.checked,
      instantFeedback: true,
      explicitIds: missedIds,
    });
  });

  els.backHomeBtn.addEventListener("click", () => {
    switchView("home", els.homeHeading);
  });

  els.filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.reviewFilter = btn.dataset.filter || "all";
      els.filterButtons.forEach((b) => b.classList.toggle("active", b === btn));
      renderReviewList();
    });
  });

  window.addEventListener("beforeunload", () => {
    if (state.activeSession) {
      saveActiveSession(state.activeSession);
    }
  });
}

// --- Bootstrap ---
async function init() {
  initThemeController();
  initFormValidationSync();
  initDialogs();
  bindEvents();

  const savedName = getLastStudentName();
  if (savedName) {
    els.studentNameInput.value = savedName;
  }

  try {
    els.loadStatus.hidden = false;
    const [bcResp, qldaResp] = await Promise.all([
      fetch("./data/questions.json", { cache: "no-cache" }),
      fetch("./data/qlda-questions.json", { cache: "no-cache" }),
    ]);

    if (!bcResp.ok) throw new Error(`Blockchain HTTP ${bcResp.status}`);
    if (!qldaResp.ok) throw new Error(`QLDA HTTP ${qldaResp.status}`);

    const [bcData, qldaData] = await Promise.all([bcResp.json(), qldaResp.json()]);
    if (!Array.isArray(bcData) || bcData.length === 0 || !Array.isArray(qldaData) || qldaData.length === 0) {
      throw new Error("Dữ liệu câu hỏi không hợp lệ");
    }

    state.banks.blockchain = bcData;
    state.banks.qlda = qldaData;
    els.loadStatus.hidden = true;
    renderHomeSummaryAndHistory();
  } catch (err) {
    console.error("Failed to load questions:", err);
    els.loadStatus.hidden = false;
    els.loadStatusText.textContent = "Không thể tải đầy đủ bộ câu hỏi (Blockchain / Quản lý dự án). Vui lòng tải lại trang.";
  }
}

init();
