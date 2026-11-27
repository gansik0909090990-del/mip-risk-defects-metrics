'use strict';

// Replays the exact checks and execute() function from common.js + lab.js.
// A minimal DOM shim is used only to let the browser-oriented scripts initialize.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class StubElement {
  addEventListener() {}
  insertAdjacentHTML() {}
  set innerHTML(value) { this._html = value; }
  get innerHTML() { return this._html || ''; }
  set textContent(value) { this._text = value; }
  get textContent() { return this._text || ''; }
  set value(value) { this._value = value; }
  get value() { return this._value || ''; }
}

const elements = new Map();
global.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new StubElement());
    return elements.get(id);
  },
  querySelectorAll() { return []; }
};

const source =
  fs.readFileSync(path.join(__dirname, 'common.js'), 'utf8') +
  '\n' +
  fs.readFileSync(path.join(__dirname, 'lab.js'), 'utf8') +
  '\n;globalThis.__mipLab = { checks, execute };\n';

vm.runInThisContext(source, { filename: 'mip-lab-combined.js' });

const { checks, execute } = globalThis.__mipLab;
const selected = ['T03', 'T04', 'T05', 'T09'];

function run(version, fixtureAvailable) {
  const isV2 = version === 2;
  let passed = 0;
  let failed = 0;
  let blocked = 0;
  const results = [];

  for (const [id, risk, cost, title, operation, expected] of checks) {
    if (!selected.includes(id)) continue;

    if (operation.type === 'csv' && !fixtureAvailable) {
      blocked += 1;
      results.push({ id, status: 'BLOCKED', expected, actual: null });
      continue;
    }

    const actual = execute(operation, isV2);
    const ok = Object.keys(expected).every(
      key => Object.is(actual[key], expected[key])
    );

    if (ok) passed += 1;
    else failed += 1;

    results.push({
      id,
      status: ok ? 'PASS' : 'FAIL',
      expected,
      actual
    });
  }

  return {
    run: version === 2
      ? (fixtureAvailable ? 'R1' : 'R3')
      : 'R2',
    version,
    fixtureAvailable,
    selected,
    cost: checks
      .filter(item => selected.includes(item[0]))
      .reduce((sum, item) => sum + item[2], 0),
    passed,
    failed,
    blocked,
    notRun: checks.length - selected.length,
    totalCatalog: checks.length,
    results
  };
}

const output = [
  run(2, true),
  run(1, true),
  run(2, false)
];

process.stdout.write(JSON.stringify(output, null, 2) + '\n');
