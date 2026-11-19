// Targeted checks for Reading Questions V1: content, evidence model, answer/attempt state, and the rules that keep
// questions separate from vocabulary and Practice.
//
//   npm run test:questions
//
// Offline and pure: the real question logic and the real V1 content module. No network, no browser.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
register(pathToFileURL(resolve(ROOT, "scripts/ts-loader.mjs")));
const href = (path) => pathToFileURL(resolve(ROOT, path)).href;
const src = (path) => readFileSync(resolve(ROOT, path), "utf8");
const q = await import(href("src/lib/reading/questions.ts"));
const { citiesCongestion: unit } = await import(href("src/data/cities-congestion.ts"));
const { paragraphs, questions } = unit;

let passes = 0, failures = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else failures++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };
const byId = (id) => questions.find((item) => item.id === id);
const [Q1, Q2, Q3, Q4, Q5] = questions;
const WRONG = { "q1-new-roads": "true", "q2-strike-roads": "ran", "q3-switched-to-cycling": "true", "q4-oslo-bergen": "a", "q5-fairness": "a" };
const RIGHT = { "q1-new-roads": "false", "q2-strike-roads": "Ran alongside", "q3-switched-to-cycling": "not-given", "q4-oslo-bergen": "b", "q5-fairness": "b" };
const answerAll = (state, answers) => Object.entries(answers).reduce((s, [id, value]) => q.setAnswer(s, id, value), state);
const fresh = () => q.createQuestionState(questions);

// ---- 1. content -----------------------------------------------------------------------------------------------------
const words = paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
check("1 the V1 passage is the reviewed POC passage: 6 paragraphs, 450-600 words", paragraphs.length === 6 && words >= 450 && words <= 600, `${paragraphs.length} paragraphs, ${words} words`);
check("1 title and provenance are preserved", unit.title === "Why Cities Struggle to Clear Their Roads" && /OECD/.test(unit.sourceNotes.join()) && /NBER/.test(unit.sourceNotes.join()) && /ScienceDirect/.test(unit.sourceNotes.join()));
check("1 five questions with unique ids, in the reviewed mix", questions.length === 5 && new Set(questions.map((item) => item.id)).size === 5 && questions.map((item) => item.type).join() === "true-false-not-given,sentence-completion,true-false-not-given,multiple-choice,multiple-choice", questions.map((item) => item.type).join());
check("1 only two interaction primitives: choice (options + answer) and text (accepted answers)", questions.every((item) => (q.isChoiceQuestion(item) ? item.options.some((option) => option.id === item.answer) && item.accepted === undefined : item.accepted?.length > 0 && item.options === undefined)));
check("1 every question carries the required metadata (id, type, prompt, answer, evidence, explanation)", questions.every((item) => item.id && item.type && item.prompt && item.evidence && item.explanation && (q.isChoiceQuestion(item) ? item.answer : item.accepted.length)));
check("1 diagnostic metadata is authored but is internal: it is never referenced by the learner UI", questions.every((item) => item.diagnostic?.lexicalUnits.length && item.diagnostic.discourse && item.diagnostic.possibleBreakdowns.length) && !/diagnostic/i.test(src("src/components/prototype/reading-questions.tsx")) && !/diagnostic/i.test(src("src/components/prototype/reading-session.tsx")));
check("1 explanations are short, simple-English lines (no mini-lessons)", questions.every((item) => item.explanation.length <= 160 && item.explanation.split(". ").length <= 2), questions.map((item) => item.explanation.length).join());

// ---- 2. evidence model ----------------------------------------------------------------------------------------------------
check("2 contradiction (Q1): points at a paragraph and carries exact spans from it", Q1.evidence.kind === "contradiction" && Q1.evidence.spans.length >= 1 && Q1.evidence.spans.every((span) => paragraphs[Q1.evidence.paragraph].includes(span)));
check("2 support (Q2, Q4, Q5): exact span inside the evidence paragraph", [Q2, Q4, Q5].every((item) => item.evidence.kind === "support" && item.evidence.spans.length >= 1 && item.evidence.spans.every((span) => paragraphs[item.evidence.paragraph].includes(span))));
check("2 Not Given (Q3) is an absence-region: a real paragraph, and NO span (none is faked)", Q3.evidence.kind === "absence-region" && Q3.evidence.spans === undefined && Number.isInteger(Q3.evidence.paragraph) && Q3.evidence.paragraph < paragraphs.length);
check("2 the Not Given statement is genuinely absent from the whole passage (cycling is never mentioned)", !/cycl|bike|bicycle/i.test(paragraphs.join(" ")));
check("2 every evidence paragraph exists", questions.every((item) => item.evidence.paragraph >= 0 && item.evidence.paragraph < paragraphs.length));
check("2 the answers are grounded in the passage: Q1/Q4/Q5 claims appear in their evidence spans", /rarely lasts/.test(paragraphs[0]) && /Oslo put it into its public transport network/.test(paragraphs[3]) && /Bergen spent it on new roads/.test(paragraphs[3]) && /What counts is where different groups live/.test(paragraphs[4]) && /ran alongside busy transit lines/.test(paragraphs[1]));
const view = JSON.stringify(q.evidenceView(Q3)) + JSON.stringify(q.evidenceView(Q1));
check("2 evidence navigation exposes no answer: the view is only the question id and the paragraph, the same shape for every kind", Object.keys(q.evidenceView(Q1)).join() === "questionId,paragraph" && Object.keys(q.evidenceView(Q3)).join() === "questionId,paragraph" && !/not-given|false|contradiction|absence|rarely/.test(view), view);
check("2 the passage marks the evidence region only: one light paragraph mark that shifts no layout, not the answer, the kind or a sentence", src("src/components/prototype/reading-session.tsx").includes("marked={inQuestions && evidence?.paragraph === pIndex}") && src("src/components/prototype/reading-session.tsx").includes("rounded bg-primary-subtle shadow-[0_0_0_10px_var(--primary-subtle)]") && !/-my-1.5/.test(src("src/components/prototype/reading-session.tsx")));

// ---- 3. answer state: any order, persistence, unanswered, first check never reveals --------------------------------------
let s = fresh();
s = q.setAnswer(s, "q4-oslo-bergen", "b");
s = q.setAnswer(s, "q1-new-roads", "false");
check("3 answers can be given in any order and persist", s["q4-oslo-bergen"].answer === "b" && s["q1-new-roads"].answer === "false" && s["q2-strike-roads"].answer === "");
check("3 nothing is graded while answering: every question is still open", Object.values(s).every((p) => p.status === "open" && p.checks === 0));
check("3 'Check answers' is available with nothing answered (no minimum)", q.canCheck(fresh()));
const empty = q.checkAnswers(fresh(), questions);
check("3 unanswered questions are treated as needing review, not as punished errors", Object.values(empty).every((p) => p.status === "review" && p.needed && p.checks === 1));
const first = q.checkAnswers(answerAll(fresh(), { ...WRONG, "q1-new-roads": "false", "q4-oslo-bergen": "b" }), questions);
check("3 first check marks correct answers and sends wrong ones to review", first["q1-new-roads"].status === "correct" && first["q4-oslo-bergen"].status === "correct" && ["q2-strike-roads", "q3-switched-to-cycling", "q5-fairness"].every((id) => first[id].status === "review"));
check("3 first check does NOT reveal a wrong answer: review state carries no reveal and only one check is counted", ["q2-strike-roads", "q3-switched-to-cycling", "q5-fairness"].every((id) => first[id].status !== "revealed" && first[id].checks === 1));
check("3 an answer is not required for every question; a correct text answer ignores case, spacing and punctuation", q.isCorrectAnswer(Q2, "  Ran   Alongside. ") && q.isCorrectAnswer(Q2, "run alongside") && !q.isCorrectAnswer(Q2, "ran") && !q.isCorrectAnswer(Q2, "") && q.isCorrectAnswer(Q1, "false") && !q.isCorrectAnswer(Q1, ""));

// ---- 4. retry and reveal --------------------------------------------------------------------------------------------------
const stillSame = q.checkAnswers(first, questions);
check("4 an unchanged, unreviewed re-check changes nothing", JSON.stringify(stillSame) === JSON.stringify(first) && !q.canCheck(first));
let reviewed = q.markReviewed(first, "q5-fairness");
check("4 reviewing the evidence makes the next check a meaningful retry (only for that question)", reviewed["q5-fairness"].dirty && !reviewed["q2-strike-roads"].dirty && q.canCheck(reviewed));
const retry1 = q.checkAnswers(reviewed, questions);
check("4 still wrong after a meaningful retry: the answer is revealed (second and last check)", retry1["q5-fairness"].status === "revealed" && retry1["q5-fairness"].checks === 2 && retry1["q2-strike-roads"].status === "review");
check("4 a retry that is now correct is marked correct and still counted as needing another look", (() => { const r = q.checkAnswers(q.markReviewed(q.setAnswer(first, "q5-fairness", "b"), "q5-fairness"), questions); return r["q5-fairness"].status === "correct" && r["q5-fairness"].needed; })());
check("4 changing the answer after a check is also a meaningful retry", (() => { const r = q.setAnswer(first, "q2-strike-roads", "ran alongside"); return r["q2-strike-roads"].dirty && q.checkAnswers(r, questions)["q2-strike-roads"].status === "correct"; })());
check("4 changed but still wrong WITHOUT reviewing: not revealed, stays in review, answer hidden", (() => { const r = q.checkAnswers(q.setAnswer(first, "q5-fairness", "c"), questions); return r["q5-fairness"].status === "review" && !r["q5-fairness"].reviewed && r["q5-fairness"].checks === 2 && !q.canCheck(r) && !q.allResolved(r); })());
check("4 changing the answer repeatedly never unlocks the reveal; only reviewing the evidence does", (() => { let r = first; for (const value of ["c", "d", "c", "d"]) r = q.checkAnswers(q.setAnswer(r, "q5-fairness", value), questions); if (r["q5-fairness"].status !== "review") return false; r = q.checkAnswers(q.markReviewed(r, "q5-fairness"), questions); return r["q5-fairness"].status === "revealed"; })());
check("4 corrected answer without reviewing: marked correct normally, review not required", (() => { const r = q.checkAnswers(q.setAnswer(first, "q5-fairness", "b"), questions); return r["q5-fairness"].status === "correct" && !r["q5-fairness"].reviewed && r["q5-fairness"].needed; })());
check("4 reviewed first, then changed to another wrong answer: reveal (evidence was reviewed)", (() => { const r = q.checkAnswers(q.setAnswer(q.markReviewed(first, "q5-fairness"), "q5-fairness", "c"), questions); return r["q5-fairness"].status === "revealed"; })());
check("4 a text question follows the same rule (Q2: changed and wrong stays in review; reviewed then wrong reveals)", (() => { const a = q.checkAnswers(q.setAnswer(first, "q2-strike-roads", "beside"), questions); const b = q.checkAnswers(q.markReviewed(a, "q2-strike-roads"), questions); return a["q2-strike-roads"].status === "review" && b["q2-strike-roads"].status === "revealed"; })());
check("4 a revealed or correct question is locked: its answer cannot be changed", q.setAnswer(retry1, "q5-fairness", "a") === retry1 && q.setAnswer(first, "q1-new-roads", "true") === first);
check("4 no third attempt: after a reveal the question stays resolved however often the learner checks", (() => { let r = retry1; for (let i = 0; i < 3; i++) r = q.checkAnswers(q.markReviewed(r, "q5-fairness"), questions); return r["q5-fairness"].status === "revealed" && r["q5-fairness"].checks === 2; })());
check("4 the revealed answer text and explanation exist for every question", questions.every((item) => q.correctAnswerText(item).length > 0 && item.explanation.length > 0));
check("4 Q4's revealed explanation is the reviewed one-liner", Q4.explanation === "Oslo spent the money on public transport, while Bergen spent it on roads." && q.correctAnswerText(Q4).startsWith("Oslo spent the income on public transport"));
check("4 every wrong-then-reviewed path ends resolved in at most two checks (no infinite loop)", (() => { let r = q.checkAnswers(fresh(), questions); for (const item of questions) r = q.markReviewed(r, item.id); r = q.checkAnswers(r, questions); return q.allResolved(r) && Object.values(r).every((p) => p.checks <= q.MAX_CHECKS); })());

// ---- 4b. Q2 accepted answers match the instruction and the passage ----------------------------------------------------------
check("4b every accepted Q2 answer is 1-3 words and the primary one is copied from the evidence paragraph", Q2.accepted.every((item) => { const n = q.normalizeAnswer(item).split(" ").length; return n >= 1 && n <= 3; }) && paragraphs[Q2.evidence.paragraph].includes(Q2.accepted[0]));
check("4b the in-sentence answer is accepted in both tenses and rejects partial or unrelated answers", ["ran alongside", "Ran  Alongside.", "run alongside"].every((a) => q.isCorrectAnswer(Q2, a)) && ["alongside", "ran", "beside", "next to", "ran alongside the"].every((a) => !q.isCorrectAnswer(Q2, a)));

// ---- 4c. choice UI semantics and mobile input size (source-level; real behaviour is in check:reading-questions) ----------------
const ui = readFileSync(resolve(ROOT, "src/components/prototype/reading-questions.tsx"), "utf8");
check("4c radio group: roving tabindex and arrow-key handling", /tabIndex=\{index === tabStop \? 0 : -1\}/.test(ui) && /ArrowDown/.test(ui) && /ArrowUp/.test(ui));
check("4c graded states: green + '✓ Correct answer'; the revealed wrong pick is light red + '× Your answer'; a selected ungraded option is neutral", /Correct answer/.test(ui) && /Your answer/.test(ui) && /shownMine \? "border-danger bg-danger-subtle"/.test(ui) && /border-foreground bg-surface-subtle/.test(ui));
check("4c typed answers follow the same colour semantics: green when confirmed correct, red only when confirmed wrong after a reveal (never for review), with '× Your answer'", /confirmedCorrect \? "border-success bg-success-subtle" : confirmedWrong \? "border-danger bg-danger-subtle"/.test(ui) && /confirmedWrong = progress\.status === "revealed"/.test(ui) && /Your answer\{vi/.test(ui));
check("4c the needs-review block is amber (warning tokens), never red", /border-warning\/40 bg-warning-subtle/.test(ui) && !/review[^\n]*danger/i.test(ui.slice(ui.indexOf("function Feedback"), ui.indexOf("function Feedback") + 900)));
check("4c the text input keeps its focus ring classes (focus-visible:ring-2)", /lg:text-support focus-visible:outline-none focus-visible:ring-2/.test(ui));
check("4c the text answer is 16px below the desktop breakpoint", /text-base lg:text-support/.test(ui));

// ---- 5. completion --------------------------------------------------------------------------------------------------------
const allRight = q.checkAnswers(answerAll(fresh(), RIGHT), questions);
check("5 everything correct at the first check resolves the set with no question needing another look", q.allResolved(allRight) && q.needAnotherLookCount(allRight) === 0);
check("5 the set is not resolved while any question is in review", !q.allResolved(first) && q.needAnotherLookCount(first) === 3);
check("5 completion needs no score: the counts are 'needed another look', not a percentage", !/score|\d\/\d|percent/i.test(src("src/components/prototype/reading-questions.tsx").replace(/Question \{number\}/g, "")));

// ---- 6. state hygiene -----------------------------------------------------------------------------------------------------
const before = JSON.stringify(first);
q.setAnswer(first, "q2-strike-roads", "x"); q.markReviewed(first, "q5-fairness"); q.checkAnswers(first, questions);
check("6 state transitions are pure: the previous state is never mutated", JSON.stringify(first) === before);

// ---- 7. questions are separate from vocabulary and Practice ----------------------------------------------------------------
const logic = src("src/lib/reading/questions.ts"), panel = src("src/components/prototype/reading-questions.tsx"), session = src("src/components/prototype/reading-session.tsx");
check("7 questions never create saved vocabulary: neither the logic nor the questions UI can save, and neither imports storage or sessions", !/guest-storage|saveWord|savedItemFor|sessionMeaningFor/.test(logic + panel));
check("7 questions never create Practice items: neither imports Practice planning", !/planPractice|planDay2|lib\/reading\/practice/.test(logic + panel));
check("7 the session saves only through the existing lookup path (addMeaning); the question handlers never call it", (session.match(/saveWord\(/g) ?? []).length === 1 && /const addMeaning = /.test(session) && !/(onAnswer|setAnswer|checkAnswers|markReviewed|reviewInReading|backToQuestions)[^;\n]*(addMeaning|saveWord|setSavedItems)/.test(session));
const beginPracticeBody = session.match(/const beginPractice = \(\) => \{([\s\S]*?)\n  \};/)?.[1] ?? "";
check("7 'Practice N meanings' enters Day 0 Practice directly through beginPractice (selection hop removed; every saved meaning is active)", /onPractice=\{beginPractice\}/.test(session) && /setActive\(savedIds\);\s*setStep\("practice"\);/.test(beginPracticeBody) && !/setStep\("selection"\)/.test(beginPracticeBody));
check("7 no automatic vocabulary diagnosis: no copy tells the learner which word they missed", !/probably|don't understand|do not understand|you missed|unknown word/i.test(panel + session));

// ---- 8. Vietnamese support is the same question object --------------------------------------------------------------------
check("8 every prompt, option and explanation has authored Vietnamese; it carries no answer of its own", questions.every((item) => item.promptVi && item.explanationVi && (!q.isChoiceQuestion(item) || item.options.every((option) => option.textVi))));
check("8 Vietnamese is shown only on request (or when the session language is already VI), never as a replacement", /viOverride \?\? language === "VI"/.test(session) && /\{vi && /.test(panel));
check("8 translation cannot change correctness: the answer logic never reads Vietnamese", !/Vi\b/.test(logic.replace(/promptVi|textVi|explanationVi|instructionVi/g, "")) && !/(promptVi|textVi|explanationVi)/.test(logic.slice(logic.indexOf("export function isCorrectAnswer"), logic.indexOf("/** The text of the correct answer"))));
check("8 the passage and the evidence are not translated: no Vietnamese is attached to paragraphs or evidence", !/Vi\b/.test(JSON.stringify(unit.paragraphs)) && questions.every((item) => !("textVi" in item.evidence)));

// ---- 9. integration and other passages unchanged --------------------------------------------------------------------------
const passages = src("src/data/reading-passages.ts");
check("9 the new unit is a dedicated passage entry; the other three passages have no questions", passages.includes("questions: citiesCongestion.questions") && passages.split("questions:").length - 1 === 1 && passages.includes("questions?: ReadingQuestion[]"));
check("9 passages without questions keep their original end-of-reading action", /hasQuestions \? \(/.test(session) && /Finish reading/.test(session) && /"Continue"/.test(session));
check("9 the end-of-passage primary action is 'Check your understanding'; there is no skip / finish-without-questions control (normal navigation is enough)", /Check your understanding/.test(session) && !/Skip questions|Finish without questions|leaveQuestions|onLeave/.test(session + panel));
check("9 no learner-facing reading-time estimate is rendered anywhere (the data field may remain)", ["src/components/prototype/reading-session.tsx", "src/components/prototype/urban-transport-prototype.tsx", "src/components/home-view.tsx", "src/app/reading/page.tsx"].every((file) => !/estimatedMinutes|~d+ min|~3 min/.test(src(file))));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
