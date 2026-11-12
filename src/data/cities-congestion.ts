import type { ContextSupport } from "@/lib/reading/context-support";
import type { ReadingQuestion } from "@/lib/reading/questions";
import { TRUE_FALSE_NOT_GIVEN } from "@/lib/reading/questions";

/**
 * Reading Questions V1 content: one source-grounded passage and its five comprehension questions.
 *
 * Provenance: an original Wordly passage written from facts read in the OECD literature review
 * (Environment Working Paper No. 211, ENV/WKP(2023)3), Anciaes, Cheng and Watkins (2025, Journal of Transport &
 * Health 41, 101984) and the NBER Digest summary of Anderson's study of the 2003 Los Angeles transit strike
 * (July 2013). No source sentence is copied. The questions are written from this passage, not from the sources.
 * Vietnamese is authored support for the SAME question, options and explanation; it has no say in the answer.
 *
 * The question mix is what the V1 experiment tested. It is not a requirement for other passages.
 */
export const citiesCongestion = {
  slug: "cities-congestion",
  title: "Why Cities Struggle to Clear Their Roads",
  paragraphs: [
    "When traffic builds up, the first idea for many city leaders is simple: build more road. Wider streets and new highways seem to offer extra space for everyone. Yet the evidence suggests that the relief rarely lasts. Faster journeys make driving more attractive, so more people take to the road, and some families move farther from work because the trip now looks manageable. After a few years the new lanes are full again, and the city has more roads, more cars and much the same delays.",
    "For this reason, many researchers argue that cities should reduce how much people drive and give them something else to use. One unplanned test of the second half of that idea took place in Los Angeles in 2003, when transit workers went on strike and buses and trains stopped running. Delays on the city's highways rose by almost half. They rose most on the roads that ran alongside busy transit lines. Only a minority of commuters ride public transport, yet those who do keep a large number of cars off crowded roads.",
    "Charging drivers to enter busy areas is the most discussed way of cutting car use. Singapore, London and Stockholm are among the cities that have tried it, and studies of these schemes found that traffic in the charged areas fell by roughly 6 to 22 per cent. However, charging seems to work best when it is not the only change. In several of these cities, public transport was improved at the same time, which gave drivers a realistic alternative. Charges also tempt people to look for ways round them. In Gothenburg, traffic grew on the roads that circled the charged zone, and in Singapore, more vehicles than before entered just outside the charging hours.",
    "What a city does with the money also matters. Oslo and Bergen both introduced charges, but they spent the income differently. Oslo put it into its public transport network, and congestion fell. Bergen spent it on new roads, and congestion rose. The two cities show that the same tool can lead to opposite results, depending on what it pays for.",
    "Fairness is harder to settle. A review of the research found that most studies see charges as unfair to people on low incomes, who are hit harder by the extra cost. The picture is not the same everywhere, though. If wealthier households live in the suburbs and drive into the centre, they pay most of the charge, and the scheme can work in favour of poorer residents. What counts is where different groups live, whether they own cars, and whether they have a good bus or train service to switch to.",
    "Planners therefore have several ways to soften the burden. They can use the income to improve public transport, offer discounts to the people most affected, and explain clearly what the scheme is for. Support for new charges is often low at first, but it tends to grow when people understand the purpose and see the money spent on transport. No single measure works in every city. The most promising approach is a combination of limits on driving and good alternatives, shaped to local conditions.",
  ],
  sourceNotes: [
    "Original Wordly passage written from verified OECD (ENV/WKP(2023)3), ScienceDirect (Anciaes, Cheng and Watkins, 2025) and NBER Digest (July 2013) evidence.",
  ],
  /**
   * Selective Context Support POC: two encounters an editor validated against a real exact MW sense (see
   * `src/lib/reading/context-support.ts`). Pointers only: no definition, canonical form, source or Vietnamese is
   * stored here, and short glosses are keyed by the sense id in `practice-glosses.ts`. `alongside` is deliberately
   * NOT mapped: two or more of its MW senses stay plausible, so it keeps the normal chooser.
   *
   * Editorial reasons (a mapping may bypass the chooser only when ONE sense is confidently defensible):
   *  - attractive (adj:2 "a feature or quality that people like"): driving is made a more appealing option. Sense 1 is
   *    about physical appearance (MW examples: a flower arrangement, a smile) and cannot apply to driving.
   *  - relief: mapping REMOVED (final audit, 2026-11-12). "the relief rarely lasts" fits both noun:1 (a pleasant feeling someone has when
   *    something unpleasant stops: drivers' relief) and noun:2 (the reducing of something unpleasant: the easing of congestion). The earlier
   *    reasoning rested on the sentence naming no experiencer, which is an absence, not evidence. No editor can confidently validate ONE
   *    sense, so `relief` uses the runtime chooser (both senses stay reachable). Do not re-add it without a defensible reason.
   *  - alternative (noun:1 "something that can be chosen instead"): "a realistic alternative" is a noun; the adjective
   *    senses cannot take "a realistic" as a modifier.
   */
  contextSupport: [
    { sentence: "Faster journeys make driving more attractive, so more people take to the road, and some families move farther from work because the trip now looks manageable.", wordIndex: 5, surface: "attractive", senseId: "mw:attractive:adjective:2", senseCheck: "fe920dde" },
    { sentence: "In several of these cities, public transport was improved at the same time, which gave drivers a realistic alternative.", wordIndex: 18, surface: "alternative", senseId: "mw:alternative:noun:1", senseCheck: "75bcfde1" },
  ] satisfies ContextSupport[],
  questions: [
    {
      id: "q1-new-roads",
      type: "true-false-not-given",
      skill: "contradiction",
      instruction: "Does the passage say this is true, false or not given?",
      instructionVi: "Bài đọc nói phát biểu này là đúng, sai hay không được đề cập?",
      prompt: "Building new roads is a reliable long-term way to end congestion.",
      promptVi: "Xây thêm đường mới là cách đáng tin cậy để chấm dứt tắc nghẽn giao thông về lâu dài.",
      options: TRUE_FALSE_NOT_GIVEN,
      answer: "false",
      evidence: {
        kind: "contradiction",
        paragraph: 0,
        spans: [
          "the relief rarely lasts",
          "After a few years the new lanes are full again, and the city has more roads, more cars and much the same delays",
        ],
      },
      explanation: "New roads help only for a short time: after a few years the new lanes are full again.",
      explanationVi: "Đường mới chỉ giúp được trong thời gian ngắn: sau vài năm, các làn đường mới lại đầy xe.",
      diagnostic: {
        lexicalUnits: ["relief", "rarely", "lanes", "full again"],
        discourse: "The frequency adverb \"rarely\" is negative, and \"Yet\" signals a contrast with the hopeful sentence before it.",
        possibleBreakdowns: [
          "Reading \"rarely\" as positive.",
          "Stopping at the first sentences without reaching the contrast.",
          "Taking \"the new lanes are full again\" as describing the first day.",
        ],
      },
    },
    {
      id: "q2-strike-roads",
      type: "sentence-completion",
      skill: "detail and reference",
      instruction: "Write one to three words from the passage.",
      instructionVi: "Viết từ một đến ba từ lấy từ bài đọc.",
      prompt: "During the Los Angeles strike, delays were greatest on roads that ______ busy transit lines.",
      promptVi: "Trong cuộc đình công ở Los Angeles, tình trạng chậm trễ nặng nhất trên những con đường ______ các tuyến giao thông công cộng đông khách.",
      accepted: ["ran alongside", "run alongside"],
      evidence: {
        kind: "support",
        paragraph: 1,
        spans: ["They rose most on the roads that ran alongside busy transit lines"],
      },
      explanation: "Delays rose most on the roads that ran alongside busy transit lines.",
      explanationVi: "Tình trạng chậm trễ tăng nhiều nhất trên những con đường chạy song song với các tuyến giao thông công cộng đông khách.",
      diagnostic: {
        lexicalUnits: ["ran alongside", "transit lines", "rose most"],
        discourse: "\"They\" refers back to the delays in the previous sentence.",
        possibleBreakdowns: [
          "Not linking \"They\" to \"Delays\".",
          "Reading \"rose most\" as a total instead of a comparison.",
          "Not recognising \"transit lines\" as trains and buses.",
        ],
      },
    },
    {
      id: "q3-switched-to-cycling",
      type: "true-false-not-given",
      skill: "unsupported information",
      instruction: "Does the passage say this is true, false or not given?",
      instructionVi: "Bài đọc nói phát biểu này là đúng, sai hay không được đề cập?",
      prompt: "Most drivers who faced a charge switched to cycling.",
      promptVi: "Phần lớn tài xế phải trả phí đã chuyển sang đi xe đạp.",
      options: TRUE_FALSE_NOT_GIVEN,
      answer: "not-given",
      evidence: {
        // Not Given: there is no sentence that answers it. The learner is returned to the region about
        // charging and asked whether the information is actually stated. No span is invented.
        kind: "absence-region",
        paragraph: 2,
      },
      explanation: "The passage says drivers were given a realistic alternative, but it never says what most of them chose. Cycling is not mentioned.",
      explanationVi: "Bài đọc nói tài xế có một lựa chọn thay thế thực tế, nhưng không nói phần lớn họ đã chọn gì. Đi xe đạp không được nhắc đến.",
      diagnostic: {
        lexicalUnits: ["alternative", "charged areas"],
        discourse: "Unstated information: an alternative existing is not the same as most drivers choosing it.",
        possibleBreakdowns: [
          "Taking \"alternative\" to mean cycling.",
          "Answering from general knowledge instead of the text.",
          "Not separating \"an alternative existed\" from \"most drivers switched\".",
        ],
      },
    },
    {
      id: "q4-oslo-bergen",
      type: "multiple-choice",
      skill: "cause and effect",
      prompt: "Why did congestion fall in Oslo but rise in Bergen?",
      promptVi: "Vì sao tắc nghẽn giao thông giảm ở Oslo nhưng lại tăng ở Bergen?",
      options: [
        { id: "a", text: "Oslo's charge was higher.", textVi: "Mức phí ở Oslo cao hơn." },
        { id: "b", text: "Oslo spent the income on public transport, while Bergen spent it on roads.", textVi: "Oslo dùng nguồn thu cho giao thông công cộng, còn Bergen dùng cho đường sá." },
        { id: "c", text: "Bergen never introduced a charge.", textVi: "Bergen chưa bao giờ áp dụng khoản phí nào." },
        { id: "d", text: "Bergen had more people.", textVi: "Bergen có đông dân hơn." },
      ],
      answer: "b",
      evidence: {
        kind: "support",
        paragraph: 3,
        spans: ["Oslo put it into its public transport network, and congestion fell. Bergen spent it on new roads, and congestion rose"],
      },
      explanation: "Oslo spent the money on public transport, while Bergen spent it on roads.",
      explanationVi: "Oslo dùng số tiền cho giao thông công cộng, còn Bergen dùng cho đường sá.",
      diagnostic: {
        lexicalUnits: ["put it into", "the income", "public transport network"],
        discourse: "\"it\" refers to the income in the earlier sentences; the two cities are set side by side in a parallel contrast.",
        possibleBreakdowns: [
          "Not resolving \"it\".",
          "Missing that the paragraph contrasts the two cities.",
          "Choosing an option that sounds plausible but is not in the text.",
        ],
      },
    },
    {
      id: "q5-fairness",
      type: "multiple-choice",
      skill: "contrast and qualification",
      prompt: "What does the passage suggest about whether congestion charges are unfair to poorer residents?",
      promptVi: "Bài đọc gợi ý điều gì về việc phí chống tắc nghẽn có bất công với cư dân nghèo hơn hay không?",
      options: [
        { id: "a", text: "They always are.", textVi: "Luôn luôn bất công." },
        { id: "b", text: "It depends on where groups live, whether they own cars, and what transport alternatives they have.", textVi: "Điều đó phụ thuộc vào nơi các nhóm người sinh sống, họ có sở hữu xe hơi hay không và họ có những lựa chọn giao thông thay thế nào." },
        { id: "c", text: "They never are.", textVi: "Không bao giờ bất công." },
        { id: "d", text: "They affect all residents equally.", textVi: "Chúng ảnh hưởng đến mọi cư dân như nhau." },
      ],
      answer: "b",
      evidence: {
        kind: "support",
        paragraph: 4,
        spans: ["What counts is where different groups live, whether they own cars, and whether they have a good bus or train service to switch to"],
      },
      explanation: "It depends on where different groups live, whether they own cars, and whether they have good public transport to switch to.",
      explanationVi: "Điều đó phụ thuộc vào nơi các nhóm người khác nhau sinh sống, họ có sở hữu xe hơi hay không và họ có phương tiện công cộng tốt để chuyển sang hay không.",
      diagnostic: {
        lexicalUnits: ["what counts", "switch to", "work in favour of"],
        discourse: "A general finding is followed by a qualification (\"though\"), a conditional (\"If wealthier households...\") and a cleft sentence (\"What counts is...\").",
        possibleBreakdowns: [
          "Reading only \"most studies see charges as unfair\" and ignoring \"The picture is not the same everywhere, though\".",
          "Not following the conditional.",
          "Unfamiliarity with the \"What counts is...\" structure.",
        ],
      },
    },
  ] satisfies ReadingQuestion[],
};
