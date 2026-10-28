"use client";

import { useState } from "react";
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
  createPracticeSession,
  continuePracticeAfterReview,
  getMeaningContext,
  getNextPracticePrompt,
  getSessionMeanings,
  getSessionOutstandingCount,
  PracticeOutcome,
  PracticePrompt,
  PracticeSession,
  recordPracticeAttempt,
} from "@/data/practice-session";
import { updateSavedWordLearning, useSavedWords } from "@/lib/guest-storage";

type PracticeState = "home" | "question" | "quick-review" | "complete";

export default function PracticePage() {
  const { language, setLanguage } = useLanguage();
  const { savedWords } = useSavedWords();
  const [practiceState, setPracticeState] = useState<PracticeState>("home");
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<PracticePrompt | null>(
    null
  );

  const startPractice = () => {
    const initialSession = createPracticeSession(savedWords);
    const next = getNextPracticePrompt(initialSession);
    if (!next) return;

    setSession(next.session);
    setCurrentPrompt(next.prompt);
    setPracticeState("question");
  };

  const exitPractice = () => {
    setCurrentPrompt(null);
    setSession(null);
    setPracticeState("home");
  };

  const completePrompt = (outcome: PracticeOutcome) => {
    if (!session || !currentPrompt) return;

    // Meaning-completion point: correct / self-confirmed clears the meaning
    // from the session (see recordPracticeAttempt). Anything else asks for
    // another look. Exiting mid-exercise never reaches this function.
    const succeeded = outcome === "correct" || outcome === "self-confirmed";
    // The no-context Choose fallback is not meaningful practice evidence, so a
    // correct answer there leaves the learning fields untouched.
    const isContextlessChoose =
      currentPrompt.exerciseType === "recall-meaning" &&
      getMeaningContext(currentPrompt.meaning) === null;

    if (!(succeeded && isContextlessChoose)) {
      updateSavedWordLearning(
        currentPrompt.meaningId,
        succeeded
          ? { hasPracticed: true, needsAnotherLook: false }
          : { needsAnotherLook: true }
      );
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

    return (
      <PracticeComplete
        language={language}
        onLanguageChange={setLanguage}
        meaningCount={meaningCount}
        needsFuturePracticeCount={getSessionOutstandingCount(session)}
        onPracticeAgain={startPractice}
      />
    );
  }

  return (
    <PracticeHome
      language={language}
      onLanguageChange={setLanguage}
      savedMeanings={savedWords}
      onStart={startPractice}
    />
  );
}
