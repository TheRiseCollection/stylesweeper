// QA hardening 95 (11-20-2026). The extension's own suite needs a downloaded VS Code
// (vscode-test), which a gate can't run. This drives the SHIPPED bundle (dist/extension.js)
// through a stub `vscode` module with a real JSX fixture, so the extraction logic is
// tested on every push.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const FIXTURE = [
  "import React from 'react';",
  'export const Card = () => (',
  '  <div style={{ color: "red"; padding: 4px; }}>hi</div>',
  ');',
].join('\n');

function run({ picks, className }) {
  const writes = {}, edits = [];
  const doc = {
    fileName: '/w/src/Card.jsx',
    getText: () => FIXTURE,
    positionAt: (o) => ({ o }),
    lineAt: () => ({ text: FIXTURE.split('\n')[0] }),
  };
  const vscode = {
    Range: class { constructor(a, b) { this.a = a; this.b = b; } },
    Position: class { constructor(l, c) { this.l = l; this.c = c; } },
    Uri: { file: (p) => ({ fsPath: p }) },
    FileType: { Directory: 2 },
    commands: { registerCommand: (_, fn) => { vscode._cmd = fn; return {}; } },
    window: {
      activeTextEditor: { document: doc, edit: async (cb) => cb({ replace: (r, t) => edits.push(['replace', t]), insert: (p, t) => edits.push(['insert', t]) }) },
      showQuickPick: async () => picks.shift(),
      showInputBox: async () => className,
      showErrorMessage: () => {}, showInformationMessage: () => {}, showWarningMessage: () => {},
    },
    workspace: {
      workspaceFolders: [{ uri: { fsPath: '/w' } }],
      findFiles: async () => [],
      fs: {
        stat: async (u) => { if (!(u.fsPath in writes)) throw new Error('missing'); return { type: 1 }; },
        createDirectory: async () => {},
        writeFile: async (u, b) => { writes[u.fsPath] = Buffer.from(b).toString(); },
        readFile: async (u) => Buffer.from(writes[u.fsPath] || ''),
      },
    },
  };
  const load = Module._load;
  Module._load = function (req, ...rest) { return req === 'vscode' ? vscode : load.call(this, req, ...rest); };
  delete require.cache[require.resolve('../dist/extension.js')];
  const ext = require('../dist/extension.js');
  Module._load = load;
  const origLog = console.log; console.log = () => {};
  ext.activate({ subscriptions: [] });
  return vscode._cmd().finally(() => { console.log = origLog; }).then(() => ({ writes, edits }));
}

test('an inline style becomes a CSS rule and a class', async () => {
  const { writes, edits } = await run({ picks: ['Create New CSS File', 'Yes', 'Yes'], className: 'card' });
  const css = Object.values(writes).join('');
  assert.match(css, /\.card \{ color: "red"; padding: 4px; \}/);
  assert.deepEqual(edits.filter((e) => e[0] === 'replace').map((e) => e[1]), ['className="card"']);
  assert.ok('/w/style-sweeper/Card.css' in writes, 'the CSS file is named after the JSX file, inside style-sweeper/');
});

test('saying No at the confirmation changes nothing', async () => {
  const { writes, edits } = await run({ picks: ['Create New CSS File', 'No'], className: 'card' });
  assert.equal(edits.length, 0);
  assert.equal(Object.values(writes).join(''), '', 'no CSS written after No');
});
