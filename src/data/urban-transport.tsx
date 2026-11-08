export type PrototypeWord = {
  id: string;
  word: string;
  partOfSpeech: string;
  definition: string;
  definitionVi: string;
  example: string;
  exampleVi: string;
  /** Optional short usage pattern; only set where the controlled data has an obvious one. */
  usage?: string;
  check: { prompt: string; options: string[]; answer: number };
  practice: { sentence: string; options: string[]; answer: number };
};

export const urbanWords: PrototypeWord[] = [
  {
    id: "prototype:reluctant:adj:1",
    word: "reluctant",
    usage: "reluctant to + verb",
    partOfSpeech: "adjective",
    definition: "not willing or eager to do something",
    definitionVi: "miễn cưỡng; không muốn làm điều gì",
    example: "Residents may remain reluctant to change their travel habits.",
    exampleVi: "Người dân có thể vẫn miễn cưỡng thay đổi thói quen đi lại.",
    check: {
      prompt: "Why might residents be reluctant to stop driving?",
      options: ["They do not really want to change.", "They cannot travel at all.", "They travel too often."],
      answer: 0,
    },
    practice: {
      sentence: "Even though the metro was cheaper, many residents were ___ to stop driving.",
      options: ["reluctant", "revenue", "integrated", "congestion"],
      answer: 0,
    },
  },
  {
    id: "prototype:congestion:noun:1",
    word: "congestion",
    usage: "congestion charge",
    partOfSpeech: "noun",
    definition: "a situation in which roads or places are too crowded, especially with traffic",
    definitionVi: "tình trạng ùn tắc, đặc biệt là ùn tắc giao thông",
    example: "Congestion charges require drivers to pay when entering busy parts of a city.",
    exampleVi: "Phí ùn tắc yêu cầu tài xế trả tiền khi đi vào các khu vực đông đúc của thành phố.",
    check: {
      prompt: "Which situation shows congestion?",
      options: ["Cars are barely moving on a packed road.", "A bus arrives early.", "A cyclist uses an empty lane."],
      answer: 0,
    },
    practice: {
      sentence: "The city introduced a charge to reduce traffic ___ in the centre.",
      options: ["revenue", "congestion", "reluctant", "integrated"],
      answer: 1,
    },
  },
  {
    id: "prototype:revenue:noun:1",
    word: "revenue",
    usage: "generate revenue",
    partOfSpeech: "noun",
    definition: "money received by a business, organization, or government",
    definitionVi: "doanh thu; khoản tiền mà doanh nghiệp, tổ chức hoặc chính phủ nhận được",
    example: "The charges can generate revenue for public transport.",
    exampleVi: "Các khoản phí có thể tạo nguồn thu cho giao thông công cộng.",
    check: {
      prompt: "What could a city do with transport revenue?",
      options: ["Use the money to improve buses.", "Make commuters more reluctant.", "Create heavier traffic."],
      answer: 0,
    },
    practice: {
      sentence: "Ticket sales provide important ___ for the rail network.",
      options: ["congestion", "integrated", "revenue", "reluctant"],
      answer: 2,
    },
  },
  {
    id: "prototype:integrated:adj:1",
    word: "integrated",
    usage: "an integrated system",
    partOfSpeech: "adjective",
    definition: "with different parts connected so they work well together",
    definitionVi: "được kết nối thành một hệ thống hoạt động tốt cùng nhau",
    example: "Cities need an integrated transport system.",
    exampleVi: "Các thành phố cần một hệ thống giao thông được kết nối đồng bộ.",
    check: {
      prompt: "Which transport system is integrated?",
      options: ["Buses, trains, and bikes connect easily.", "Each service uses unrelated routes.", "Only private cars can enter."],
      answer: 0,
    },
    practice: {
      sentence: "One ticket works on buses and trains as part of an ___ network.",
      options: ["reluctant", "congestion", "revenue", "integrated"],
      answer: 3,
    },
  },
  {
    id: "prototype:commuter:noun:1",
    word: "commuter",
    partOfSpeech: "noun",
    definition: "a person who regularly travels between home and work or study",
    definitionVi: "người thường xuyên đi lại giữa nhà và nơi làm việc hoặc học tập",
    example: "Reliable rail networks can encourage commuters to leave their cars at home.",
    exampleVi: "Mạng lưới đường sắt đáng tin cậy có thể khuyến khích người đi làm để xe ở nhà.",
    check: {
      prompt: "Who is a commuter?",
      options: ["Someone who travels to work each day.", "Someone visiting a city once.", "Someone who builds roads."],
      answer: 0,
    },
    practice: { sentence: "Thousands of ___ take the train into the city each morning.", options: ["commuters", "revenues", "congestions", "integrated"], answer: 0 },
  },
  {
    id: "prototype:disproportionately:adv:1",
    word: "disproportionately",
    usage: "disproportionately affect",
    partOfSpeech: "adverb",
    definition: "to a degree that is too large or too small compared with something else",
    definitionVi: "một cách không cân xứng; chịu ảnh hưởng nhiều hoặc ít hơn so với nhóm khác",
    example: "Charges may disproportionately affect lower-income workers.",
    exampleVi: "Các khoản phí có thể ảnh hưởng không cân xứng đến người lao động thu nhập thấp.",
    check: {
      prompt: "If a fee disproportionately affects low-income workers, what does that mean?",
      options: ["It affects them more heavily than other groups.", "It affects everyone equally.", "It does not affect them."],
      answer: 0,
    },
    practice: { sentence: "Higher fares may ___ affect people on low incomes.", options: ["reluctant", "disproportionately", "revenue", "commuter"], answer: 1 },
  },
];

export const paragraphs = [
  "As cities continue to grow, transport systems are under increasing pressure. Heavy traffic not only increases journey times but also contributes to air pollution and reduces the quality of life in urban areas.",
  "One solution adopted by many cities is to improve public transport. Reliable bus and rail networks can encourage commuters to leave their cars at home. However, simply expanding public transport may not be enough. If services are expensive, inconvenient, or poorly connected, residents may remain reluctant to change their travel habits.",
  "Some governments have therefore introduced measures to discourage private car use. Congestion charges, for example, require drivers to pay when entering busy parts of a city. Supporters argue that these policies can reduce traffic and generate revenue for public transport. Critics, however, point out that such charges may disproportionately affect lower-income workers who have few alternatives.",
  "Urban planners are also paying greater attention to cycling and walking. Dedicated cycle lanes and pedestrian-friendly streets can provide affordable alternatives for short journeys. The long-term challenge is therefore not simply to build more roads, but to create an integrated transport system that allows people to move around cities efficiently.",
];
