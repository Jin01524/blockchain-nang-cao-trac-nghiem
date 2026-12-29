import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  OPTION_LETTERS,
  buildSessionQuestions,
  formatDuration,
  gradeAttempt,
  pickRandomQuestions,
  prepareQuestionItem,
  validateStudentName,
} from "../public/js/quiz-engine.js";
import { createServer } from "../server.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUESTIONS_PATH = path.resolve(__dirname, "../public/data/questions.json");
const QLDA_QUESTIONS_PATH = path.resolve(__dirname, "../public/data/qlda-questions.json");

function assertValidBank(questions, expectedCount, label) {
  assert.equal(questions.length, expectedCount, `${label} must have ${expectedCount} questions`);
  const seenIds = new Set();
  const seenPrompts = new Set();

  for (const q of questions) {
    assert.equal(typeof q.id, "number", `${label} id must be number`);
    assert.ok(!seenIds.has(q.id), `${label}: Duplicate ID ${q.id}`);
    seenIds.add(q.id);

    assert.ok(typeof q.question === "string" && q.question.length > 5, `${label}: Empty question on #${q.id}`);
    const stem = q.question.trim().toLowerCase();
    assert.ok(!seenPrompts.has(stem), `${label}: Duplicate prompt on #${q.id}`);
    seenPrompts.add(stem);

    const optValues = [];
    for (const letter of OPTION_LETTERS) {
      const val = q.options?.[letter];
      assert.ok(typeof val === "string" && val.trim().length > 0, `${label}: Missing option ${letter} on #${q.id}`);
      optValues.push(val.trim());
    }
    assert.equal(new Set(optValues).size, 4, `${label}: Duplicate option text on #${q.id}`);
    assert.ok(OPTION_LETTERS.includes(q.answer), `${label}: Invalid answer on #${q.id}`);
    assert.ok(typeof q.topic === "string" && q.topic.length > 0, `${label}: Missing topic on #${q.id}`);
    assert.ok(typeof q.explanation === "string" && q.explanation.length > 10, `${label}: Short explanation on #${q.id}`);
  }
}

test("questions.json contains 80 complete and valid Blockchain questions", async () => {
  const questions = JSON.parse(await fs.readFile(QUESTIONS_PATH, "utf-8"));
  assertValidBank(questions, 80, "Blockchain");
});

test("qlda-questions.json contains 100 complete and valid QLDA questions", async () => {
  const questions = JSON.parse(await fs.readFile(QLDA_QUESTIONS_PATH, "utf-8"));
  assertValidBank(questions, 100, "QLDA");
});

test("validateStudentName rejects empty/short names and normalizes spacing", () => {
  assert.equal(validateStudentName("").valid, false);
  assert.equal(validateStudentName("   ").valid, false);
  assert.equal(validateStudentName("A").valid, false);
  assert.equal(validateStudentName("A".repeat(81)).valid, false);

  const ok = validateStudentName("  Nguyễn   Văn   An  ");
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, "Nguyễn Văn An");
});

test("pickRandomQuestions selects 50 unique questions from both 80 and 100 banks without mutating input", async () => {
  const bcBank = JSON.parse(await fs.readFile(QUESTIONS_PATH, "utf-8"));
  const qldaBank = JSON.parse(await fs.readFile(QLDA_QUESTIONS_PATH, "utf-8"));

  const originalBcFirst = bcBank[0].id;
  const pickedBc = pickRandomQuestions(bcBank, 50);
  assert.equal(pickedBc.length, 50);
  assert.equal(new Set(pickedBc.map((q) => q.id)).size, 50);
  assert.equal(bcBank[0].id, originalBcFirst);

  const originalQldaFirst = qldaBank[0].id;
  const pickedQlda = pickRandomQuestions(qldaBank, 50);
  assert.equal(pickedQlda.length, 50);
  assert.equal(new Set(pickedQlda.map((q) => q.id)).size, 50);
  assert.equal(qldaBank[0].id, originalQldaFirst);
});

test("prepareQuestionItem preserves answer correctness when shuffling options", async () => {
  const bank = JSON.parse(await fs.readFile(QLDA_QUESTIONS_PATH, "utf-8"));
  const sample = bank[0];
  const expectedText = sample.options[sample.answer];

  const prepared = prepareQuestionItem(sample, true, () => 0.25);
  assert.equal(prepared.options[prepared.correctAnswer], expectedText);
});

test("buildSessionQuestions supports random-50, full-bank mode, and gradeAttempt", async () => {
  const bcBank = JSON.parse(await fs.readFile(QUESTIONS_PATH, "utf-8"));
  const qldaBank = JSON.parse(await fs.readFile(QLDA_QUESTIONS_PATH, "utf-8"));

  assert.equal(buildSessionQuestions(bcBank, { mode: "all" }).length, 80);
  assert.equal(buildSessionQuestions(bcBank, { mode: "all-80" }).length, 80);
  assert.equal(buildSessionQuestions(qldaBank, { mode: "all" }).length, 100);

  const sessionQuestions = buildSessionQuestions(qldaBank, { mode: "random-50", shuffleOptions: true });
  assert.equal(sessionQuestions.length, 50);

  const selections = {};
  for (let i = 0; i < 40; i += 1) {
    selections[sessionQuestions[i].id] = sessionQuestions[i].correctAnswer;
  }
  for (let i = 40; i < 45; i += 1) {
    const wrongLetter = OPTION_LETTERS.find((l) => l !== sessionQuestions[i].correctAnswer);
    selections[sessionQuestions[i].id] = wrongLetter;
  }

  const graded = gradeAttempt(sessionQuestions, selections);
  assert.equal(graded.totalQuestions, 50);
  assert.equal(graded.correctCount, 40);
  assert.equal(graded.wrongCount, 5);
  assert.equal(graded.unansweredCount, 5);
  assert.equal(graded.score10, 8);
  assert.equal(graded.percent, 80);
  assert.equal(graded.reviewItems.length, 50);
});

test("formatDuration formats mm:ss and hh:mm:ss cleanly", () => {
  assert.equal(formatDuration(0), "00:00");
  assert.equal(formatDuration(65), "01:05");
  assert.equal(formatDuration(3661), "01:01:01");
});

test("index.html and app.js use relative paths for GitHub Pages compatibility", async () => {
  const html = await fs.readFile(path.resolve(__dirname, "../public/index.html"), "utf-8");
  const appJs = await fs.readFile(path.resolve(__dirname, "../public/js/app.js"), "utf-8");

  assert.match(html, /href="\.\/favicon\.svg"/);
  assert.match(html, /href="\.\/css\/styles\.css/);
  assert.match(html, /src="\.\/js\/app\.js/);
  assert.match(appJs, /fetch\("\.\/data\/questions\.json"/);
  assert.match(appJs, /fetch\("\.\/data\/qlda-questions\.json"/);
});

test("HTTP server serves healthz, index.html, both question banks, and blocks traversal", async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/healthz`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.status, "ok");

    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    assert.match(homeRes.headers.get("content-type") || "", /text\/html/);
    const html = await homeRes.text();
    assert.match(html, /Blockchain/);
    assert.match(html, /Quản lý dự án/);

    const bcRes = await fetch(`${baseUrl}/data/questions.json`);
    assert.equal(bcRes.status, 200);
    const bcQuestions = await bcRes.json();
    assert.equal(bcQuestions.length, 80);

    const qldaRes = await fetch(`${baseUrl}/data/qlda-questions.json`);
    assert.equal(qldaRes.status, 200);
    const qldaQuestions = await qldaRes.json();
    assert.equal(qldaQuestions.length, 100);

    const traversalRes = await fetch(`${baseUrl}/../server.js`);
    assert.ok(traversalRes.status === 403 || traversalRes.status === 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
