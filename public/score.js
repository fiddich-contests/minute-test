// Picks the result with the most votes; a tie goes to the type chosen most recently.
export function pickResult(test, answers) {
  const counts = new Map(test.results.map((r) => [r.id, 0]));
  const lastSeen = new Map();
  answers.forEach((optIndex, qIndex) => {
    const opt = test.questions[qIndex]?.options[optIndex];
    if (!opt || !counts.has(opt.result)) return;
    counts.set(opt.result, counts.get(opt.result) + 1);
    lastSeen.set(opt.result, qIndex);
  });
  let best = test.results[0];
  for (const r of test.results) {
    const c = counts.get(r.id);
    const b = counts.get(best.id);
    if (c > b || (c === b && (lastSeen.get(r.id) ?? -1) > (lastSeen.get(best.id) ?? -1))) best = r;
  }
  return best;
}
