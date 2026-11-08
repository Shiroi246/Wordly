/**
 * Hand-written new-context sentences for the Urban Transport prototype, keyed by
 * exact sense id. Each sentence uses the SAME sense as the saved meaning, in a
 * different topic from the Reading. Not AI-generated.
 *
 * Quality bar: the blank must be identifiable from MEANING, not from guessing
 * the author's sentence. Every entry was checked against "could several ordinary
 * words fit equally well without knowing the target?" and given clues until the
 * target is the natural answer. A sense that cannot reach that bar with a
 * natural sentence has NO entry (reduce, improve, grow, expand, affect, argue,
 * adopt, expensive, reliable, connected, network): it gets another task type.
 *
 * "___" marks the blank. `answer` is the form the sentence needs; the lemma and
 * the form the learner clicked are always accepted too. `accept` lists extra
 * correct answers where a close synonym is a natural fit (feedback still shows
 * the target word).
 */
export interface NewContext {
  sentence: string;
  answer: string;
  accept?: string[];
}

export const NEW_CONTEXTS: Record<string, NewContext> = {
  // Curated target words
  "prototype:reluctant:adj:1": { sentence: "Maya was ___ to accept the promotion because she would have to move abroad.", answer: "reluctant", accept: ["unwilling", "hesitant"] },
  "prototype:revenue:noun:1": { sentence: "The museum depends on ticket sales for most of its ___.", answer: "revenue", accept: ["income"] },
  "prototype:integrated:adj:1": { sentence: "Instead of separate tickets for buses, trains, and trams, the city created an ___ network in which one card works on every service.", answer: "integrated", accept: ["unified"] },
  "prototype:congestion:noun:1": { sentence: "Airport officials changed the security process to reduce ___ during busy travel periods.", answer: "congestion", accept: ["overcrowding", "crowding"] },
  "prototype:commuter:noun:1": { sentence: "Because they make the same journey between home and work every weekday, ___ are often offered discounted season tickets.", answer: "commuters" },
  "prototype:disproportionately:adv:1": { sentence: "Because the fee is the same for everyone, it takes a far larger share of a low salary, so it ___ affects poorer workers.", answer: "disproportionately" },

  // Controlled phrases
  "prototype:phrase:pay-attention": { sentence: "She was thinking about something else and did not ___ to the safety briefing, so she did not know where the emergency exits were.", answer: "pay attention", accept: ["pays attention", "paid attention", "paying attention"] },
  "prototype:phrase:quality-of-life": { sentence: "Surveys of the city measure clean air, short commutes, healthcare, and green spaces to rate residents’ overall ___.", answer: "quality of life" },
  "prototype:phrase:public-transport": { sentence: "Many students cannot afford a car, so they depend on ___: the buses, trains, and trams that anyone can use for a small fare.", answer: "public transport" },
  "prototype:phrase:congestion-charge": { sentence: "To reduce traffic in the city centre, the council introduced a ___: drivers must pay a daily fee to enter the busiest streets.", answer: "congestion charge", accept: ["congestion charges"] },
  "prototype:phrase:travel-habits": { sentence: "After she started working from home, her ___ changed: she stopped taking the train every day and rarely left her neighbourhood.", answer: "travel habits" },

  // Dictionary senses of other words in the passage
  "mw:pollution:noun:1": { sentence: "Smoke from factories and cars has made the air in the city dirty and unsafe to breathe, and the ___ is getting worse every year.", answer: "pollution", accept: ["air pollution"] },
  "mw:contribute:verb:2": { sentence: "Stress, noise, and a poor diet can all ___ to bad sleep, although none of them is the only cause.", answer: "contribute" },
  "mw:system:noun:1": { sentence: "The hospital’s registration, laboratory, and pharmacy programs were joined into one computer ___, with every part working together to share patient records.", answer: "system" },
  "mw:city:noun:1": { sentence: "Tokyo is a huge ___ with millions of residents, tall office towers, and a busy subway network.", answer: "city", accept: ["metropolis"] },
  "mw:resident:noun:1": { sentence: "Several ___ who live on the street next to the building site complained about the noise.", answer: "residents" },
  "mw:traffic:noun:1": { sentence: "Cars, buses, and trucks were barely moving on the bridge this morning because of the heavy ___.", answer: "traffic", accept: ["congestion"] },
  "mw:measure:noun:4": { sentence: "Installing smoke alarms and fire doors are two safety ___ the council has taken to protect tenants.", answer: "measures" },
  "mw:transport:noun:1": { sentence: "The tour price covers the hotel, meals, and ___ between cities by coach.", answer: "transport", accept: ["transportation"] },
  "mw:introduce:verb:2": { sentence: "Next month the shop will ___ a loyalty card for the first time; until now it has never had one.", answer: "introduce", accept: ["launch"] },
  "mw:charge:noun:4": { sentence: "The museum is free to enter, so there is no ___ for visitors, although they may leave a donation.", answer: "charge", accept: ["fee", "cost"] },
  "mw:policy:noun:1": { sentence: "The ministry published a new national ___ setting out the government’s official plan for reducing energy use.", answer: "policy", accept: ["strategy"] },
  "mw:solution:noun:1": { sentence: "After years of complaints about the noisy road, the council finally found a ___ that solved the problem.", answer: "solution", accept: ["answer", "fix"] },
  "mw:alternative:noun:1": { sentence: "The restaurant serves only meat dishes, so vegetarians have no ___: it is the meat or nothing.", answer: "alternative", accept: ["option", "choice"] },
  "mw:quality:noun:1": { sentence: "Two cameras may cost the same, but they can differ greatly in the ___ of their photos: one is sharp and the other is blurry.", answer: "quality" },
  "mw:service:noun:1": { sentence: "The council runs a free bus ___ that carries elderly residents to the hospital every morning.", answer: "service", accept: ["scheme"] },
  "mw:government:noun:1": { sentence: "The ___ of the country, led by the president and her ministers, announced a new tax on fuel.", answer: "government" },
  "mw:critic:noun:1": { sentence: "The newspaper’s film ___ wrote that the acting was brilliant but the story was weak, and gave the movie three stars.", answer: "critic", accept: ["reviewer"] },
  "mw:critic:noun:2": { sentence: "Supporters praised the new tax, but one ___ argued that it was unfair and would hurt small businesses.", answer: "critic", accept: ["opponent"] },
  "mw:planner:noun:1": { sentence: "The wedding ___ booked the venue, arranged the flowers, and organized the music for the couple.", answer: "planner" },
  "mw:planner:noun:2": { sentence: "The city ___ studied maps and population data to decide where to build new roads, schools, and housing.", answer: "planner" },
  "mw:pressure:noun:1": { sentence: "Before a long ride, use a gauge to check the air ___ in your bicycle tyres.", answer: "pressure" },
  "mw:private:adjective:1": { sentence: "The sign says ‘Members only’, so this beach is ___ and the general public cannot use it.", answer: "private" },
  "mw:dedicated:adjective:1": { sentence: "She is a ___ teacher who works late every evening and gives up her weekends to help her students.", answer: "dedicated", accept: ["committed"] },
  "mw:dedicated:adjective:2": { sentence: "The school built a ___ computer room that is used only for coding classes and nothing else.", answer: "dedicated" },
  "mw:discourage:verb:1": { sentence: "Harsh criticism from the coach can ___ young players and make them lose confidence in themselves.", answer: "discourage" },
  "mw:discourage:verb:3": { sentence: "High parking fees are meant to ___ people from driving into the centre, so that fewer of them do it.", answer: "discourage", accept: ["deter"] },
};
