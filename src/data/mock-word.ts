import type { WordEntry } from "@/types/dictionary";

export const MOCK_WORD_ENTRY: WordEntry = {
  word: "substantial",
  ipa: "/səbˈstæn.ʃəl/",
  partOfSpeech: "adjective",
  meanings: [
    {
      id: "substantial-adj-1",
      frequencyLabel: "Common meaning",
      tags: ["Academic", "IELTS"],
      definition: "Large in amount, value, or importance.",
      definitionVi: "Đáng kể, lớn về số lượng, giá trị hoặc tầm quan trọng.",
      example: "The company made a substantial investment in renewable energy.",
      exampleVi: "Công ty đã đầu tư một khoản đáng kể vào năng lượng tái tạo.",
      collocations: [
        "substantial amount",
        "substantial increase",
        "substantial evidence",
      ],
    },
    {
      id: "substantial-adj-2",
      frequencyLabel: "Less common meaning",
      tags: [],
      definition: "Large and strongly built.",
      definitionVi: "To lớn và chắc chắn.",
      example: "They lived in a substantial stone building.",
      exampleVi: "Họ sống trong một tòa nhà bằng đá to lớn và kiên cố.",
    },
  ],
  connections: [
    {
      id: "substance-noun-1",
      word: "substance",
      partOfSpeech: "noun",
      definition: "material or the essential part of something",
      definitionVi: "vật chất hoặc phần cốt lõi của một điều gì đó",
    },
    {
      id: "substantially-adv-1",
      word: "substantially",
      partOfSpeech: "adverb",
      definition: "to a large or important degree",
      definitionVi: "ở mức độ lớn hoặc quan trọng",
    },
  ],
  synonyms: ["significant", "considerable", "major"],
};
