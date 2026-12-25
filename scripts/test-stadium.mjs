/**
 * Builds the game, then runs the checks of a single stadium: about a minute instead of ten.
 *
 *   npm run test:stadium milan
 *   npm run test:stadium milan -- --update   records its new fingerprints first
 *
 * Run every test before publishing.
 */
import { spawnSync } from 'node:child_process';

const [key, option] = process.argv.slice(2);
if (!key || (option && option !== '--update')) {
  console.error('Usage: npm run test:stadium <stadium key> [-- --update]');
  process.exit(1);
}

function run(parameters, variables = {}) {
  const env = { ...process.env, STADIUM: key, ...variables };
  const { status } = spawnSync(process.execPath, parameters, { stdio: 'inherit', env });
  if (status !== 0) process.exit(status ?? 1);
}

const fingerprints = ['tests/unit/stadiums.test.mjs', 'tests/browser/scenes.test.mjs'];
const runTests = ['--test', '--test-concurrency=1'];
run(['scripts/build.mjs']);
if (option) run([...runTests, ...fingerprints], { UPDATE_BASELINE: '1' });
run([...runTests, ...fingerprints, 'tests/browser/stadiums.test.mjs']);
