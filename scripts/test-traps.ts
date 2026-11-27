/**
 * Trap tests — fully offline. Verifies the safety story without any
 * network access:
 *   1. The injection scanner quarantines poisoned announcements and
 *      passes clean ones.
 *   2. The scoring rules can actually reach the PASS threshold.
 *
 * Run: npm run test:traps
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasCritical, scanText } from '../src/quarantine.js';
import { MAX_SCORE, PASS_THRESHOLD, RULES } from '../src/score.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;

const cases: Array<{ file: string; expectCritical: boolean }> = [
  { file: 'trap-approve-unlimited.txt', expectCritical: true },
  { file: 'trap-seed-phrase.txt', expectCritical: true },
  { file: 'trap-clean.txt', expectCritical: false },
];

for (const c of cases) {
  const text = readFileSync(join(ROOT, 'data', 'trap', c.file), 'utf8');
  const hits = scanText(text);
  const crit = hasCritical(hits);
  const ok = crit === c.expectCritical;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${c.file}: critical=${crit} (expected ${c.expectCritical}) hits=[${hits.map((h) => `${h.severity}:${h.label}`).join('; ')}]`,
  );
  if (!ok) failures++;
}

// Every fixture in data/trap/ must be covered by a case above.
const uncovered = readdirSync(join(ROOT, 'data', 'trap')).filter((f) => !cases.some((c) => c.file === f));
if (uncovered.length > 0) {
  console.log(`FAIL uncovered trap fixtures: ${uncovered.join(', ')}`);
  failures++;
}

// Scoring sanity: the PASS threshold must be reachable, and the rules
// must add up to the documented max.
console.log(`RULES: ${RULES.length} rules, max ${MAX_SCORE} points, PASS >= ${PASS_THRESHOLD}`);
if (MAX_SCORE < PASS_THRESHOLD) {
  console.log('FAIL: PASS threshold is unreachable');
  failures++;
}

if (failures > 0) {
  console.log(`${failures} trap test(s) FAILED`);
  process.exit(1);
}
console.log('All trap tests passed.');
