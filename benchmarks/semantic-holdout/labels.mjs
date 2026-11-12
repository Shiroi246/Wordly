// Human labels for the HOLDOUT (2026-11-12). Written after the passages and BEFORE looking at what Wordly returned for these
// clicks. A label says what a careful reader would accept in that sentence, at the level the evidence supports:
//
//   accept    a regular expression over the dictionary DEFINITION of the sense(s) a careful reader would accept
//   pos       the part of speech of the use in the sentence
//   ambiguous true when a careful reader cannot confidently pick one sense (no gold sense is manufactured)
//
// This is NOT a gold standard for every click: it labels a diverse sample so coverage (is an acceptable sense reachable?)
// and ranking (where does it sit?) can be measured separately. Human uncertainty is valid evidence.
export const HOLDOUT_LABELS = [
  { passage: "coastal-town", needle: "relied on fishing", word: "relied", accept: /depend|trust/i, pos: "verb" },
  { passage: "coastal-town", needle: "fish stocks collapsed", word: "stocks", accept: /supply|amount|quantity|number/i, pos: "noun" },
  { passage: "coastal-town", needle: "harbour fell quiet", word: "harbour", accept: /port|sheltered|ships|boats/i, pos: "noun" },
  { passage: "coastal-town", needle: "The council decided", word: "council", accept: /group of people|govern|city|town/i, pos: "noun" },
  { passage: "coastal-town", needle: "A recent survey found", word: "survey", accept: /study|question|examination|ask/i, pos: "noun" },
  { passage: "coastal-town", needle: "town adjusts", word: "adjusts", accept: /change|fit|used to/i, pos: "verb" },
  { passage: "coastal-town", needle: "the strategy will not work", word: "strategy", accept: /plan/i, pos: "noun" },
  { passage: "sleep", needle: "suffer from heart problems", word: "suffer", accept: /pain|illness|disease|affected|experience/i, pos: "verb" },
  { passage: "sleep", needle: "a lack of rest", word: "lack", accept: /not enough|absence|without/i, pos: "noun" },
  { passage: "sleep", needle: "affects memory and mood", word: "mood", accept: /state of mind|feeling|emotion/i, pos: "noun" },
  { passage: "sleep", needle: "because bright light", word: "bright", accept: /shin|light|strong/i, pos: "adjective" },
  { passage: "sleep", needle: "release of the hormone", word: "release", accept: /act of|letting|giving off|freeing|put out/i, pos: "noun" },
  { passage: "sleep", needle: "A regular routine", word: "routine", accept: /regular|usual|habit/i, pos: "noun" },
  { passage: "remote-work", needle: "new ways to measure performance", word: "performance", accept: /how well|ability|work|doing/i, pos: "noun" },
  { passage: "remote-work", needle: "blur the line", word: "blur", accept: /unclear|less clear|indistinct/i, pos: "verb" },
  { passage: "canal", needle: "canal was dug by hand", word: "dug", accept: /hole|break up|remove|earth|ground|make/i, pos: "verb" },
  { passage: "canal", needle: "charged a toll", word: "toll", accept: /fee|charge|money|payment|pay/i, pos: "noun" },
  { passage: "canal", needle: "upkeep of several locks", word: "locks", accept: /canal|water|gate|section/i, pos: "noun" },
  { passage: "canal", needle: "have been converted into flats", word: "converted", accept: /change|turn/i, pos: "verb" },
  { passage: "canal", needle: "was shaped by this narrow strip", word: "shaped", accept: /form|give|make|influence|determine/i, pos: "verb" },
  { passage: "packaging", needle: "several layers of paper", word: "layers", accept: /thickness|covering|level|sheet|single|coat/i, pos: "noun" },
  { passage: "packaging", needle: "a deposit on drink bottles", word: "deposit", accept: /money|payment|paid|pay/i, pos: "noun" },
  { passage: "packaging", needle: "plastic film altogether", word: "film", accept: /thin|layer|covering|sheet/i, pos: "noun" },
  { passage: "birds", needle: "fit tiny tags", word: "fit", accept: /attach|put|install|place/i, pos: "verb" },
  { passage: "birds", needle: "after the insects they eat have already peaked", word: "peaked", accept: /highest|maximum|reach|top/i, pos: "verb" },
  { passage: "birds", needle: "leave strips of wild grass", word: "strips", accept: /long|narrow|piece|band/i, pos: "noun" },
  { passage: "library", needle: "A group of residents has set up a petition", word: "petition", accept: /request|document|signed|signatures|formal/i, pos: "noun" },
  { passage: "library", needle: "Some branches have started", word: "branches", accept: /part|division|office|library|unit/i, pos: "noun" },
  { passage: "library", needle: "the budget was cut", word: "budget", accept: /plan|money|amount|spend/i, pos: "noun" },
  { passage: "library", needle: "the glue that holds a community together", word: "glue", ambiguous: true, accept: /substance|stick|adhesive|keep|hold|together/i, pos: "noun" },
  { passage: "library", needle: "borrowing figures have actually risen", word: "figures", accept: /number|amount|statistic|data|total/i, pos: "noun" },
  { passage: "remote-work", needle: "stipend so that staff", word: "staff", accept: /people who work|employees|workers|group/i, pos: "noun" },
  { passage: "sleep", needle: "a single bad night", word: "single", accept: /only one|one/i, pos: "adjective" },
  { passage: "coastal-town", needle: "poorly paid", word: "paid", accept: /money|pay|receive/i, pos: "adjective" },
  { passage: "sleep", needle: "its effects can last for many hours", word: "last", accept: /continue|go on|remain|endure|exist/i, pos: "verb" },
  { passage: "packaging", needle: "the picture is not simple", word: "picture", ambiguous: true, accept: /situation|general|overall|view|image/i, pos: "noun" },
  { passage: "birds", needle: "a few species now arrive", word: "species", accept: /kind|type|group|class|animals|plants/i, pos: "noun" },
  { passage: "canal", needle: "most traffic had moved to the tracks", word: "tracks", accept: /rail|path|line|metal/i, pos: "noun" },
  { passage: "remote-work", needle: "extra pressure on workers", word: "pressure", accept: /stress|strain|difficult|influence|persuade|worry/i, pos: "noun" },
];
