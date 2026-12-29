/**
 * Browser storage layer with safe localStorage access, active-session auto-save,
 * attempt history persistence, and JSON import/export validation.
 */

const KEYS = {
  HISTORY: "blockchain_quiz_history_v1",
  LAST_NAME: "blockchain_quiz_last_name_v1",
  ACTIVE_SESSION: "blockchain_quiz_active_session_v1",
};

const MAX_HISTORY_ITEMS = 100;

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getLastStudentName() {
  try {
    return window.localStorage.getItem(KEYS.LAST_NAME) || "";
  } catch {
    return "";
  }
}

export function saveLastStudentName(name) {
  try {
    window.localStorage.setItem(KEYS.LAST_NAME, name);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getHistory() {
  const list = readJson(KEYS.HISTORY, []);
  if (!Array.isArray(list)) return [];
  return list.filter((item) => item && typeof item.id === "string" && typeof item.studentName === "string");
}

export function saveAttemptToHistory(attempt) {
  const current = getHistory();
  const next = [attempt, ...current.filter((item) => item.id !== attempt.id)].slice(0, MAX_HISTORY_ITEMS);
  writeJson(KEYS.HISTORY, next);
  return next;
}

export function deleteAttemptById(id) {
  const next = getHistory().filter((item) => item.id !== id);
  writeJson(KEYS.HISTORY, next);
  return next;
}

export function clearAllHistory() {
  try {
    window.localStorage.removeItem(KEYS.HISTORY);
  } catch {
    // Ignore
  }
  return [];
}

export function getActiveSession() {
  const session = readJson(KEYS.ACTIVE_SESSION, null);
  if (!session || !Array.isArray(session.questions) || session.questions.length === 0) {
    return null;
  }
  return session;
}

export function saveActiveSession(session) {
  if (!session) {
    clearActiveSession();
    return;
  }
  writeJson(KEYS.ACTIVE_SESSION, session);
}

export function clearActiveSession() {
  try {
    window.localStorage.removeItem(KEYS.ACTIVE_SESSION);
  } catch {
    // Ignore
  }
}

/**
 * Collect distinct original question IDs that were answered incorrectly across history.
 * @returns {number[]}
 */
export function getRecentWrongQuestionIds() {
  const history = getHistory();
  const wrongIds = new Set();
  const masteredIds = new Set();

  // History is newest-first; if latest encounter of a question was correct, consider it mastered
  for (const attempt of history) {
    if (!Array.isArray(attempt.reviewItems)) continue;
    for (const item of attempt.reviewItems) {
      if (masteredIds.has(item.id) || wrongIds.has(item.id)) continue;
      if (item.isCorrect) {
        masteredIds.add(item.id);
      } else {
        wrongIds.add(item.id);
      }
    }
  }
  return Array.from(wrongIds);
}

/**
 * Compute aggregate study metrics from history.
 */
export function computeHistorySummary(history) {
  if (!Array.isArray(history) || history.length === 0) {
    return {
      totalAttempts: 0,
      bestScore10: 0,
      averageScore10: 0,
      bestPercent: 0,
      masteredCount: 0,
    };
  }

  let bestScore10 = 0;
  let bestPercent = 0;
  let sumScore10 = 0;
  const masteredIds = new Set();

  for (const attempt of history) {
    const s10 = Number(attempt.score10) || 0;
    const pct = Number(attempt.percent) || 0;
    if (s10 > bestScore10) bestScore10 = s10;
    if (pct > bestPercent) bestPercent = pct;
    sumScore10 += s10;

    if (Array.isArray(attempt.reviewItems)) {
      for (const r of attempt.reviewItems) {
        if (r.isCorrect) masteredIds.add(r.id);
      }
    }
  }

  return {
    totalAttempts: history.length,
    bestScore10,
    averageScore10: Math.round((sumScore10 / history.length) * 10) / 10,
    bestPercent,
    masteredCount: masteredIds.size,
  };
}

/**
 * Validate and merge imported JSON history array.
 * @param {unknown} payload
 * @returns {{ ok: boolean, importedCount: number, history: Array, error?: string }}
 */
export function importHistoryPayload(payload) {
  if (!Array.isArray(payload)) {
    return { ok: false, importedCount: 0, history: getHistory(), error: "File JSON phải chứa một mảng lịch sử hợp lệ." };
  }

  const validItems = payload.filter(
    (item) =>
      item &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.studentName === "string" &&
      typeof item.totalQuestions === "number" &&
      typeof item.correctCount === "number" &&
      typeof item.completedAt === "string"
  );

  if (validItems.length === 0) {
    return { ok: false, importedCount: 0, history: getHistory(), error: "Không tìm thấy lượt làm hợp lệ trong file JSON." };
  }

  const current = getHistory();
  const byId = new Map(current.map((item) => [item.id, item]));
  let added = 0;
  for (const item of validItems) {
    if (!byId.has(item.id)) {
      added += 1;
    }
    byId.set(item.id, item);
  }

  const merged = Array.from(byId.values())
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
    .slice(0, MAX_HISTORY_ITEMS);

  writeJson(KEYS.HISTORY, merged);
  return { ok: true, importedCount: added, history: merged };
}
