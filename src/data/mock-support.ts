export interface MeaningSupport {
  alternativeExplanation: string;
  alternativeExplanationVi?: string;
  contextSentence: string;
  contextExplanation: string;
  sampleSentence: string;
}

export const MOCK_SUPPORT_DATA: Record<string, MeaningSupport> = {
  "substantial-adj-1": {
    alternativeExplanation:
      "Think of something large enough to make a noticeable difference. If an investment is substantial, it is not small or minor — it is large enough to matter.",
    alternativeExplanationVi:
      "Hãy nghĩ về một điều gì đó đủ lớn để tạo ra sự khác biệt rõ rệt. Nếu một khoản đầu tư là 'substantial', nó không hề nhỏ hay thứ yếu — nó đủ lớn để mang lại ảnh hưởng thực sự.",
    contextSentence:
      "Revenue rose from $2 million to $8 million in one year. The company experienced a substantial increase in revenue.",
    contextExplanation:
      "Here, 'substantial' describes an increase that is significant, clear, and has a major measurable impact.",
    sampleSentence:
      "The new public transport system brought substantial benefits to daily commuters.",
  },
  "substantial-adj-2": {
    alternativeExplanation:
      "Think of a physical object or building that is heavy, solid, and sturdy. A substantial structure can withstand severe weather or heavy use.",
    alternativeExplanationVi:
      "Hãy hình dung một vật thể hoặc công trình kiên cố, chắc chắn và vững chãi, có thể chịu được bão tố hoặc tải trọng lớn.",
    contextSentence:
      "The ancient fortress was constructed with substantial granite walls that survived centuries of warfare.",
    contextExplanation:
      "Here, 'substantial' describes physical structures that are visibly thick, solid, and durable.",
    sampleSentence:
      "They lived in a substantial stone farmhouse surrounded by thick wooden fences.",
  },
  "substance-noun-1": {
    alternativeExplanation:
      "Think of the real physical material something is made of, or the deep, meaningful core of an idea rather than superficial talk.",
    alternativeExplanationVi:
      "Hãy nghĩ về chất liệu vật lý tạo nên sự vật, hoặc phần cốt lõi có ý nghĩa thực sự thay vì chỉ là lời nói suông.",
    contextSentence:
      "The speaker talked for over an hour, but his presentation lacked real substance and offered no concrete proposals.",
    contextExplanation:
      "Here, 'substance' refers to practical, meaningful content rather than empty words.",
    sampleSentence:
      "Scientists discovered an unknown chemical substance in the deep water sample.",
  },
  "substantially-adv-1": {
    alternativeExplanation:
      "Think of modifying an action or change by a very noticeable amount, far beyond a minor tweak.",
    alternativeExplanationVi:
      "Hãy nghĩ về việc làm thay đổi một điều gì đó ở mức độ rất rõ rệt, vượt xa một thay đổi nhỏ.",
    contextSentence:
      "After installing insulation, their heating bills decreased substantially during the winter months.",
    contextExplanation:
      "Here, 'substantially' modifies how much the bills decreased — highlighting a major, obvious reduction.",
    sampleSentence:
      "The new software update substantially improved the speed of our daily workflow.",
  },
};

export function getMeaningSupport(id: string, defaultDefinition: string): MeaningSupport {
  if (MOCK_SUPPORT_DATA[id]) {
    return MOCK_SUPPORT_DATA[id];
  }

  // Fallback for any newly saved custom item
  return {
    alternativeExplanation: `To understand this meaning clearly: ${defaultDefinition}. Notice how it functions in real communication rather than just memorizing words.`,
    contextSentence: `When used in natural context, this word clearly conveys: "${defaultDefinition}".`,
    contextExplanation: `The sentence demonstrates this specific sense in practical use.`,
    sampleSentence: `Here is a natural way to use this word in everyday English.`,
  };
}

