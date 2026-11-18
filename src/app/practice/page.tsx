"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/language-provider";
import { FillBlankExercise } from "@/components/practice/fill-blank-exercise";
import { PracticeComplete } from "@/components/practice/practice-complete";
import { PracticeHome } from "@/components/practice/practice-home";
import { PracticeShell } from "@/components/practice/practice-shell";
import { QuickReview } from "@/components/practice/quick-review";
import { ChooseMeaningExercise } from "@/components/practice/choose-meaning-exercise";
import { ExplainMeaningExercise } from "@/components/practice/explain-meaning-exercise";
import { RecallWordExercise } from "@/components/practice/recall-word-exercise";
import {
  advancePracticePass,
  createPracticeRound,
  continuePracticeAfterReview,
  getAttemptEffect,
  getNextPracticePrompt,
  getSessionMeanings,
  getSessionOutstandingCount,
  PracticeOutcome,
  PracticePrompt,
  PracticeSession,
  recordPracticeAttempt,
} from "@/data/practice-session";
import { updateSavedWordLearning, useSavedWords } from "@/lib/guest-storage";
import { isReviewReady, scheduleReview } from "@/lib/review-schedule";

type PracticeState = "home" | "question" | "quick-review" | "complete";

// Entry intent from My Words: /practice?start=1 starts a session immediately.
// Opening /practice from the navbar has no param and shows the landing page.
const START_PARAM = "start";

export default function PracticePage() {
  return (
    <Suspense>
      <PracticeFlow />
    </Suspense>
  );
}

function PracticeFlow() {
  const { language, setLanguage } = useLanguage();
  const { savedWords } = useSavedWords();
  const router = useRouter();
  const wantsImmediateStart = useSearchParams().get(START_PARAM) === "1";
  const [autoStarted, setAutoStarted] = useState(false);
  const [practiceState, setPracticeState] = useState<PracticeState>("home");
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [completedRoundIds, setCompletedRoundIds] = useState<string[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<PracticePrompt | null>(
    null
  );

  const startPractice = useCallback((completedIds: string[] = []) => {
    const ready = savedWords.filter(item => isReviewReady(item));
    const initialSession = createPracticeRound(ready.length ? ready : savedWords, completedIds);
    const next = getNextPracticePrompt(initialSession);
    if (!next) return;

    setCompletedRoundIds(completedIds);
    setSession(next.session);
    setCurrentPrompt(next.prompt);
    setPracticeState("question");
  }, [savedWords]);

  // Consume the intent once saved meanings have loaded (one guarded
  // render-phase update, not an effect), then drop it from the URL so a
  // refresh or Exit lands on the normal Practice landing page.
  if (wantsImmediateStart && !autoStarted && savedWords.length > 0) {
    setAutoStarted(true);
    startPractice();
  }

  useEffect(() => {
    if (wantsImmediateStart && autoStarted) router.replace("/practice");
  }, [wantsImmediateStart, autoStarted, router]);

  const exitPractice = () => {
    setCurrentPrompt(null);
    setSession(null);
    setPracticeState("home");
  };

  const completePrompt = (outcome: PracticeOutcome) => {
    if (!session || !currentPrompt) return;

    // See getAttemptEffect. A strong success (or any success on an already
    // practiced meaning) clears; a miss asks for another look; a weak success
    // on a New meaning persists nothing, so it stays New if the learner exits.
    // Exiting mid-exercise never reaches this function.
    const effect = getAttemptEffect(
      currentPrompt.meaning,
      currentPrompt.exerciseType,
      outcome
    );
    if (effect === "clear") {
      if (!updateSavedWordLearning(currentPrompt.meaningId, {
        ...scheduleReview(savedWords.find(item => item.id === currentPrompt.meaningId) ?? currentPrompt.meaning, true),
        hasPracticed: true,
        needsAnotherLook: false,
      })) return;
    } else if (effect === "miss") {
      if (!updateSavedWordLearning(currentPrompt.meaningId, {
        ...scheduleReview(savedWords.find(item => item.id === currentPrompt.meaningId) ?? currentPrompt.meaning, false),
        needsAnotherLook: true,
      })) return;
    }

    const nextSession = advancePracticePass(
      recordPracticeAttempt(
        session,
        currentPrompt,
        outcome
      )
    );

    if (nextSession.stage === "question") {
      const next = getNextPracticePrompt(nextSession);
      if (!next) {
        throw new Error("The current Practice pass has no next question.");
      }
      setSession(next.session);
      setCurrentPrompt(next.prompt);
      setPracticeState("question");
      return;
    }

    setSession(nextSession);
    setCurrentPrompt(null);
    setPracticeState(nextSession.stage);
  };

  const continueAfterReview = () => {
    if (!session) return;
    const nextSession = continuePracticeAfterReview(session);
    // Nothing left to retry or introduce (misses at their in-run limit).
    if (nextSession.stage !== "question") {
      setSession(nextSession);
      setCurrentPrompt(null);
      setPracticeState(nextSession.stage);
      return;
    }
    const next = getNextPracticePrompt(nextSession);
    if (!next) {
      throw new Error("The next Practice pass has no first question.");
    }
    setSession(next.session);
    setCurrentPrompt(next.prompt);
    setPracticeState("question");
  };

  if (practiceState === "question" && currentPrompt && session) {
    const meaningsLeft = getSessionOutstandingCount(session);

    return (
      <PracticeShell
        language={language}
        onLanguageChange={setLanguage}
        meaningsLeft={meaningsLeft}
        totalMeanings={session.allMeaningIds.length}
        clearedMeanings={session.clearedMeaningIds.length}
        onExit={exitPractice}
      >
        {currentPrompt.exerciseType === "recall-meaning" ? (
          <ChooseMeaningExercise
            key={currentPrompt.id}
            item={currentPrompt.meaning}
            savedMeanings={session.meanings}
            wordingIndex={currentPrompt.practiceWordingIndex}
            language={language}
            onComplete={completePrompt}
          />
        ) : currentPrompt.exerciseType === "recall-word" ? (
          <RecallWordExercise
            key={currentPrompt.id}
            item={currentPrompt.meaning}
            language={language}
            onComplete={completePrompt}
          />
        ) : currentPrompt.exerciseType === "explain-meaning" ? (
          <ExplainMeaningExercise
            key={currentPrompt.id}
            item={currentPrompt.meaning}
            language={language}
            onComplete={completePrompt}
          />
        ) : (
          <FillBlankExercise
            key={currentPrompt.id}
            item={currentPrompt.meaning}
            language={language}
            onComplete={completePrompt}
          />
        )}
      </PracticeShell>
    );
  }

  if (practiceState === "quick-review" && session) {
    return (
      <PracticeShell
        language={language}
        onLanguageChange={setLanguage}
        meaningsLeft={getSessionOutstandingCount(session)}
        totalMeanings={session.allMeaningIds.length}
        clearedMeanings={session.clearedMeaningIds.length}
        onExit={exitPractice}
      >
        <QuickReview
          meanings={getSessionMeanings(session, session.quickReviewMeaningIds)}
          language={language}
          onContinue={continueAfterReview}
        />
      </PracticeShell>
    );
  }

  if (practiceState === "complete" && session) {
    const meaningCount = new Set(
      session.attempts.map((attempt) => attempt.meaningId)
    ).size;
    const completedIds = [...new Set([...completedRoundIds, ...session.allMeaningIds])];
    const remainingCount = savedWords.filter(item => isReviewReady(item) && !completedIds.includes(item.id)).length;

    return (
      <PracticeComplete
        language={language}
        onLanguageChange={setLanguage}
        meaningCount={meaningCount}
        needsFuturePracticeCount={getSessionOutstandingCount(session)}
        remainingCount={remainingCount}
        onPracticeAgain={() => startPractice(remainingCount > 0 ? completedIds : [])}
      />
    );
  }

  return (
    <PracticeHome
      language={language}
      onLanguageChange={setLanguage}
      savedMeanings={savedWords}
      onStart={() => startPractice()}
    />
  );
}
