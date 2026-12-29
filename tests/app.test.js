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

test("questions.json contains 80 complete and valid questions", async () => {
  const raw = await fs.readFile(QUESTIONS_PATH, "utf-8");
  const questions = JSON.parse(raw);

  assert.equal(questions.length, 80);
  const seenIds = new Set();
  for (const q of questions) {
    assert.equal(typeof q.id, "number");
    assert.ok(!seenIds.has(q.id), `Duplicate ID ${q.id}`);
    seenIds.add(q.id);
    assert.ok(q.question.length > 5, `Empty question on #${q.id}`);
    for (const letter of OPTION_LETTERS) {
      assert.ok(typeof q.options[letter] === "string" && q.options[letter].length > 0, `Missing option ${letter} on #${q.id}`);
    }
    assert.ok(OPTION_LETTERS.includes(q.answer), `Invalid answer on #${q.id}`);
    assert.ok(typeof q.topic === "string" && q.topic.length > 0);
    assert.ok(typeof q.explanation === "string" && q.explanation.length > 10);
  }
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

test("pickRandomQuestions selects 50 unique questions from 80 without mutating input", async () => {
  const bank = JSON.parse(await fs.readFile(QUESTIONS_PATH, "utf-8"));
  const originalFirstId = bank[0].id;
  const picked = pickRandomQuestions(bank, 50);

  assert.equal(picked.length, 50);
  assert.equal(new Set(picked.map((q) => q.id)).size, 50);
  assert.equal(bank[0].id, originalFirstId);
});

test("prepareQuestionItem preserves answer correctness when shuffling options", async () => {
  const bank = JSON.parse(await fs.readFile(QUESTIONS_PATH, "utf-8"));
  const sample = bank[0];
  const expectedText = sample.options[sample.answer];

  const prepared = prepareQuestionItem(sample, true, () => 0.25);
  assert.equal(prepared.options[prepared.correctAnswer], expectedText);
});

test("buildSessionQuestions and gradeAttempt compute accurate scores and breakdowns", async () => {
  const bank = JSON.parse(await fs.readFile(QUESTIONS_PATH, "utf-8"));
  const sessionQuestions = buildSessionQuestions(bank, { mode: "random-50", shuffleOptions: true });
  assert.equal(sessionQuestions.length, 50);

  const selections = {};
  for (let i = 0; i < 40; i += 1) {
    selections[sessionQuestions[i].id] = sessionQuestions[i].correctAnswer;
  }
  for (let i = 40; i < 45; i += 1) {
    const wrongLetter = OPTION_LETTERS.find((l) => l !== sessionQuestions[i].correctAnswer);
    selections[sessionQuestions[i].id] = wrongLetter;
  }
  // Last 5 left unanswered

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
});

test("HTTP server serves healthz, index.html, questions.json, and blocks traversal", async () => {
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
    assert.match(html, /Blockchain nâng cao/);

    const dataRes = await fetch(`${baseUrl}/data/questions.json`);
    assert.equal(dataRes.status, 200);
    const questions = await dataRes.json();
    assert.equal(questions.length, 80);

    const traversalRes = await fetch(`${baseUrl}/../server.js`);
    assert.ok(traversalRes.status === 403 || traversalRes.status === 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
