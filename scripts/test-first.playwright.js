async (page) => {
  const base = new URL(page.url()).origin;
  const assert = (ok, label) => { if (!ok) throw new Error(label); };
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const meaning = { id: 'qa:affordable:1', word: 'affordable', partOfSpeech: 'adjective', definition: 'Not too expensive to pay for.', dateAdded: '2026-11-19', reviewStep: 2 };
  let fail = false;
  await page.route('**/api/practice-feedback', async route => {
    const body = route.request().postDataJSON();
    if (fail) return route.fulfill({ status: 503, json: { error: 'AI unavailable in this test.' } });
    return route.fulfill({ json: body.action === 'question'
      ? { meaning: body.meaning, context: 'The affordable meal cost only two dollars.', choices: [meaning.definition, 'Available only at a high price.', 'Difficult to find nearby.', 'Prepared very quickly.'], correctIndex: 0 }
      : { verdict: body.answer === 'It is affordable.' ? 'unclear' : 'correct', feedback: body.answer === 'It is affordable.' ? 'What makes the price manageable?' : 'Your example clearly shows a manageable price.' } });
  });
  await page.evaluate(m => localStorage.setItem('wordly_saved_words', JSON.stringify([m])), meaning);
  await page.goto(`${base}/practice/test-first`);
  await page.getByRole('button', { name: 'Start 1 meanings' }).click();
  await page.getByRole('radio').first().waitFor();
  assert(await page.getByRole('button', { name: 'Check answers' }).isDisabled(), 'Answer required');
  assert(await page.getByText('Incorrect', { exact: true }).count() === 0, 'No early correctness');
  await page.getByRole('radio').nth(1).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
  await page.getByText('0/1 correct in this quiz', { exact: true }).waitFor();
  await page.getByText(`Correct meaning: ${meaning.definition}`, { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Explain the meanings' }).click();
  const answer = page.getByRole('textbox');
  await page.getByRole('button', { name: 'Show saved meaning' }).click();
  await page.getByText('Read it, then explain it differently or make your own example. This attempt used help.', { exact: true }).waitFor();
  await answer.fill('It is affordable.');
  await page.getByRole('button', { name: 'Get AI feedback' }).click();
  await page.getByText('AI feedback: Not enough detail yet', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Revise my answer' }).click();
  await answer.fill('I can buy this meal with my small lunch budget.');
  fail = true;
  await page.getByRole('button', { name: 'Get AI feedback' }).click();
  await page.getByRole('alert').filter({ hasText: 'AI unavailable in this test.' }).waitFor();
  assert(await answer.inputValue() === 'I can buy this meal with my small lunch budget.', 'Failure preserves response');
  fail = false;
  await page.getByRole('button', { name: 'Get AI feedback' }).click();
  await page.getByText('AI feedback: Meaning expressed clearly', { exact: true }).waitFor();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
    await page.screenshot({ path: `.playwright-cli/test-first-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Finish round' }).click();
  await page.getByRole('heading', { name: 'Practice complete' }).waitFor();
  await page.getByText(/1 attempts used the saved meaning for help/).waitFor();
  await page.getByRole('button', { name: 'Recall once more', exact: true }).click();
  await page.getByRole('heading', { name: 'Recall once more', exact: true }).waitFor();
  assert(await answer.inputValue() === '', 'Recall must not prefill the previous response');
  assert(await page.locator('#meaning-help').count() === 0, 'Recall does not reveal the definition');
  await answer.fill('The ticket is cheap enough for my small budget.');
  await page.getByRole('button', { name: 'Get AI feedback' }).click();
  await page.getByRole('button', { name: 'Finish round' }).click();
  await page.getByRole('heading', { name: 'Practice complete' }).waitFor();
  assert(await page.getByRole('button', { name: 'Recall once more', exact: true }).count() === 0, 'Recall is bounded to one extra pass');
  await page.getByRole('link', { name: 'Go to scheduled practice', exact: true }).waitFor();
  assert(await page.evaluate(() => localStorage.getItem('wordly_saved_words')) === JSON.stringify([meaning]), 'No schedule or saved meaning mutation');
  const six = Array.from({ length: 6 }, (_, i) => ({ ...meaning, id: `qa:affordable:${i}` }));
  await page.evaluate(items => localStorage.setItem('wordly_saved_words', JSON.stringify(items)), six);
  await page.reload();
  await page.getByRole('button', { name: 'Start 5 meanings' }).click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole('radio').first().check();
    await page.getByRole('button', { name: i === 4 ? 'Check answers' : 'Next question', exact: true }).click();
  }
  await page.getByText('5/5 correct in this quiz', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Explain the meanings' }).click();
  for (let i = 0; i < 5; i++) {
    await answer.fill('A meal that fits my small budget.');
    await page.getByRole('button', { name: 'Get AI feedback' }).click();
    await page.getByRole('button', { name: i === 4 ? 'Finish round' : 'Next meaning', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Practice next 1 meanings' }).click();
  await page.getByText('Question 1 of 1', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'End round' }).click();
  assert(await page.evaluate(() => localStorage.getItem('wordly_saved_words')) === JSON.stringify(six), 'Full round and cancellation preserve storage');
  await page.evaluate(() => localStorage.setItem('wordly_saved_words', '[]'));
  await page.reload();
  await page.getByRole('link', { name: 'Go to Reading' }).waitFor();
  assert(errors.length === 0, errors.join('\n'));
  return 'PASS: single meaning, five then one, cancel, required choice, result, unclear/revise, API error/retry, hint tracking, bounded recall with cleared answers/help, review link, responsive layout, unchanged storage, empty library. AI responses mocked.';
}
