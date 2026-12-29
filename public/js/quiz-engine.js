/**
 * Pure quiz engine utilities shared between the browser app and unit tests.
 */

export const OPTION_LETTERS = ["A", "B", "C", "D"];

/**
 * Validate a student name (trimmed length between 2 and 80 characters).
 * @param {string} rawName
 * @returns {{ valid: boolean, normalized: string, message: string }}
 */
export function validateStudentName(rawName) {
  const normalized = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (normalized.length === 0) {
    return {
      valid: false,
      normalized,
      message: "Vui lòng nhập họ và tên của bạn trước khi bắt đầu.",
    };
  }
  if (normalized.length < 2) {
    return {
      valid: false,
      normalized,
      message: "Họ và tên cần có ít nhất 2 ký tự.",
    };
  }
  if (normalized.length > 80) {
    return {
      valid: false,
      normalized,
      message: "Họ và tên tối đa 80 ký tự.",
    };
  }
  return { valid: true, normalized, message: "" };
}

/**
 * Non-mutating Fisher-Yates shuffle.
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} [rng]
 * @returns {T[]}
 */
export function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Pick `count` unique random questions from the question bank.
 * @param {Array} bank
 * @param {number} [count=50]
 * @param {() => number} [rng]
 * @returns {Array}
 */
export function pickRandomQuestions(bank, count = 50, rng = Math.random) {
  if (!Array.isArray(bank) || bank.length === 0) {
    return [];
  }
  const safeCount = Math.max(1, Math.min(count, bank.length));
  return shuffleArray(bank, rng).slice(0, safeCount);
}

/**
 * Prepare a single quiz question item, optionally shuffling its A/B/C/D options.
 * @param {object} question
 * @param {boolean} [shuffleOptions=false]
 * @param {() => number} [rng]
 */
export function prepareQuestionItem(question, shuffleOptions = false, rng = Math.random) {
  const baseEntries = OPTION_LETTERS.map((letter) => ({
    originalLetter: letter,
    text: question.options[letter],
  }));

  const ordered = shuffleOptions ? shuffleArray(baseEntries, rng) : baseEntries;
  const options = {};
  let correctAnswer = question.answer;

  ordered.forEach((entry, idx) => {
    const displayLetter = OPTION_LETTERS[idx];
    options[displayLetter] = entry.text;
    if (entry.originalLetter === question.answer) {
      correctAnswer = displayLetter;
    }
  });

  return {
    id: question.id,
    question: question.question,
    topic: question.topic || "Chung",
    explanation: question.explanation || "",
    options,
    correctAnswer,
    originalAnswer: question.answer,
  };
}

/**
 * Build a full quiz session item list from a question bank and mode.
 * @param {Array} bank
 * @param {{ mode?: 'random-50'|'all'|'all-80'|'all-100'|'wrong-only', wrongIds?: number[], shuffleOptions?: boolean, rng?: () => number }} [config]
 */
export function buildSessionQuestions(bank, config = {}) {
  const {
    mode = "random-50",
    wrongIds = [],
    shuffleOptions = false,
    rng = Math.random,
  } = config;

  let selected = [];
  if (mode === "all" || mode === "all-80" || mode === "all-100") {
    selected = shuffleArray(bank, rng);
  } else if (mode === "wrong-only") {
    const wrongSet = new Set(wrongIds);
    const wrongPool = bank.filter((q) => wrongSet.has(q.id));
    selected = wrongPool.length > 0 ? shuffleArray(wrongPool, rng) : pickRandomQuestions(bank, 50, rng);
  } else {
    selected = pickRandomQuestions(bank, 50, rng);
  }

  return selected.map((q, index) => ({
    index: index + 1,
    ...prepareQuestionItem(q, shuffleOptions, rng),
  }));
}

/**
 * Grade a completed quiz session and produce topic breakdowns + review items.
 * @param {Array} sessionQuestions
 * @param {Record<string|number, string>} selections Mapping of question.id -> chosen letter ('A'|'B'|'C'|'D')
 */
export function gradeAttempt(sessionQuestions, selections = {}) {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const topicMap = new Map();

  const reviewItems = sessionQuestions.map((item) => {
    const chosen = selections[item.id] || selections[String(item.id)] || null;
    const isAnswered = Boolean(chosen && OPTION_LETTERS.includes(chosen));
    const isCorrect = isAnswered && chosen === item.correctAnswer;

    if (!isAnswered) {
      unansweredCount += 1;
    } else if (isCorrect) {
      correctCount += 1;
    } else {
      wrongCount += 1;
    }

    const topicName = item.topic || "Chung";
    const topicBucket = topicMap.get(topicName) || {
      topic: topicName,
      total: 0,
      correct: 0,
      wrong: 0,
      unanswered: 0,
    };
    topicBucket.total += 1;
    if (!isAnswered) {
      topicBucket.unanswered += 1;
    } else if (isCorrect) {
      topicBucket.correct += 1;
    } else {
      topicBucket.wrong += 1;
    }
    topicMap.set(topicName, topicBucket);

    return {
      index: item.index,
      id: item.id,
      question: item.question,
      topic: topicName,
      options: item.options,
      chosenAnswer: isAnswered ? chosen : null,
      correctAnswer: item.correctAnswer,
      isCorrect,
      isAnswered,
      explanation: item.explanation || "",
    };
  });

  const totalQuestions = sessionQuestions.length;
  const score10 = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) / 10 : 0;
  const percent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const topicStats = Array.from(topicMap.values()).map((bucket) => ({
    ...bucket,
    percent: bucket.total > 0 ? Math.round((bucket.correct / bucket.total) * 100) : 0,
  }));

  return {
    totalQuestions,
    correctCount,
    wrongCount,
    unansweredCount,
    score10,
    percent,
    topicStats,
    reviewItems,
  };
}

/**
 * Format duration in seconds to mm:ss or hh:mm:ss.
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Format an ISO timestamp into readable Vietnamese date/time.
 * @param {string} isoString
 * @returns {string}
 */
export function formatDateTimeVi(isoString) {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(date);
  } catch {
    return isoString;
  }
}
