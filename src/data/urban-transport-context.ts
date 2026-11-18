import type { ContextSupport } from "@/lib/reading/context-support";

// Task-scoped validations: transport enables movement; cycling has a reasonable cost;
// traffic helps cause pollution; long-term describes a challenge over a long period.
// Exact sentence + sense fingerprint guards against applying these to another use.
export const urbanTransportContext: ContextSupport[] = [
  {
    "sentence": "The long-term challenge is therefore not simply to build more roads, but to create an integrated transport system that allows people to move around cities efficiently.",
    "wordIndex": 19,
    "surface": "allows",
    "senseId": "mw:allow:verb:4",
    "senseCheck": "cbe7e355"
  },
  {
    "sentence": "Dedicated cycle lanes and pedestrian-friendly streets can provide affordable alternatives for short journeys.",
    "wordIndex": 8,
    "surface": "affordable",
    "senseId": "wikt:affordable:adj:b36fb967",
    "senseCheck": "b36fb967"
  },
  {
    "sentence": "Heavy traffic not only increases journey times but also contributes to air pollution and reduces the quality of life in urban areas.",
    "wordIndex": 9,
    "surface": "contributes",
    "senseId": "mw:contribute:verb:2",
    "senseCheck": "298ca0b4"
  },
  {
    "sentence": "The long-term challenge is therefore not simply to build more roads, but to create an integrated transport system that allows people to move around cities efficiently.",
    "wordIndex": 1,
    "surface": "long-term",
    "senseId": "mw:long-term:adjective:1",
    "senseCheck": "3bebab5a"
  }
];
