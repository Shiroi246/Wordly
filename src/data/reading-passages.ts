import { paragraphs as urbanParagraphs, urbanWords, type PrototypeWord } from "@/data/urban-transport";
import { citiesCongestion } from "@/data/cities-congestion";
import type { ContextSupport } from "@/lib/reading/context-support";
import type { ReadingQuestion } from "@/lib/reading/questions";

import { urbanTransportContext } from "@/data/urban-transport-context";
import urbanTransportSenses from "@/data/urban-transport-senses.json";
import urbanHeatSenses from "@/data/urban-heat-senses.json";
import aiLearningSenses from "@/data/ai-and-learning-senses.json";
import congestionSenses from "@/data/cities-congestion-senses.json";
import type { PassageSenses } from "@/lib/reading/passage-senses";

export interface ReadingPassage {
  slug: string;
  title: string;
  topic: string;
  type: string;
  estimatedMinutes: number;
  paragraphs: string[];
  curatedWords?: PrototypeWord[];
  sourceNotes?: string[];
  /** Optional comprehension questions. A passage without them reads and ends exactly as before. */
  questions?: ReadingQuestion[];
  /** Optional authored exact-sense validations for a few encounters (selective Context Support POC). */
  contextSupport?: ContextSupport[];
  contextSuggestions?: PassageSenses;
  personal?: boolean;
  suggestMeanings?: boolean;
}

export const readingPassages: ReadingPassage[] = [
  {
    slug: "urban-transport",
    title: "Rethinking urban transport",
    topic: "Urban Transport",
    type: "IELTS Reading",
    estimatedMinutes: 3,
    paragraphs: urbanParagraphs,
    curatedWords: urbanWords,
    contextSupport: urbanTransportContext,
    contextSuggestions: urbanTransportSenses,
    sourceNotes: ["Existing Wordly prototype passage."],
  },
  {
    slug: "urban-heat",
    contextSuggestions: urbanHeatSenses,
    title: "Can cities stay cool?",
    topic: "Environment",
    type: "IELTS Reading",
    estimatedMinutes: 3,
    paragraphs: [
      "As cities grow, keeping urban areas comfortable during hot weather is becoming a greater challenge. Buildings, roads, and pavements absorb heat from the sun, while densely developed areas often contain fewer trees and other natural surfaces. As a result, cities can become warmer than the surrounding countryside, an effect commonly known as the urban heat island.",
      "High temperatures do more than make daily life uncomfortable. Extreme heat can increase health risks, especially for older people, outdoor workers, and residents with existing health conditions. It can also raise demand for air conditioning and place additional pressure on electricity systems. In neighbourhoods with limited green space or poorly designed housing, the effects may be even more severe.",
      "Urban planners are therefore exploring ways to reduce heat without relying only on air conditioning. Trees can provide shade and release moisture into the air, while parks and other planted areas can replace surfaces that absorb large amounts of heat. Green roofs may also help cool buildings and provide additional environmental benefits where ground-level space is limited.",
      "However, adding greenery is not simply a matter of planting as many trees as possible. Cities must consider local climate, water availability, maintenance costs, and where cooling is needed most. A new park may improve conditions in one area while residents elsewhere remain exposed to high temperatures.",
      "For this reason, many experts argue that heat should be treated as a planning issue rather than only a weather problem. The long-term challenge is to design neighbourhoods that combine housing, transport, public space, and vegetation in ways that make cities safer and more comfortable as temperatures rise.",
    ],
    curatedWords: [],
    sourceNotes: ["Original Wordly synthesis informed by EPA urban heat island guidance and WHO heat-and-health guidance."],
  },
  {
    slug: "ai-and-learning",
    contextSuggestions: aiLearningSenses,
    title: "Can AI help students learn?",
    topic: "Technology & Education",
    type: "IELTS Reading",
    estimatedMinutes: 3,
    paragraphs: [
      "Generative artificial intelligence has quickly become part of student life. A learner can now ask a chatbot to explain a difficult idea, generate examples, summarize a text, or suggest improvements to a piece of writing. These tools can provide support within seconds, which makes them attractive to students who are studying independently.",
      "However, completing a task more efficiently does not necessarily mean that more learning has taken place. If a student asks an AI system to produce an answer and accepts it without thinking, the final work may improve while the student's own understanding remains limited. This creates a difficult question for schools: how can they use useful technology without encouraging learners to avoid the mental effort that learning requires?",
      "One approach is to use AI as a guide rather than a replacement for the learner. For example, a chatbot might provide a hint, ask the student to explain a choice, or generate a new example after the student has attempted a problem. In this role, AI can support practice while leaving important decisions to the learner.",
      "Reliability is another concern. AI-generated information can sound confident even when it is inaccurate or incomplete. Students therefore need to compare information, check evidence, and recognize when a source may not be trustworthy. These skills are becoming more important as AI tools become easier to access.",
      "The debate is therefore not simply about whether students should use AI. The more useful question may be how they use it. If schools design activities that preserve thinking, feedback, and independent judgement, AI may become a valuable learning tool. If it does most of the thinking instead, students may complete more work without developing the knowledge they need.",
    ],
    curatedWords: [],
    sourceNotes: ["Original Wordly synthesis informed by OECD Digital Education Outlook 2026 and UNESCO guidance on generative AI in education."],
  },
  {
    slug: citiesCongestion.slug,
    contextSuggestions: congestionSenses,
    title: citiesCongestion.title,
    topic: "Urban Transport",
    type: "IELTS Reading",
    estimatedMinutes: 4,
    paragraphs: citiesCongestion.paragraphs,
    curatedWords: [],
    sourceNotes: citiesCongestion.sourceNotes,
    questions: citiesCongestion.questions,
    contextSupport: citiesCongestion.contextSupport,
  },
];

export function getReadingPassage(slug: string): ReadingPassage | undefined {
  return readingPassages.find((passage) => passage.slug === slug);
}
