const assert = require('assert');
const fs = require('fs').promises;
const path = require('path');

const TEST_DIR = path.join(__dirname, 'tmp-test');
const TEST_FILE_WITH_INLINE = path.join(TEST_DIR, 'inline.html');
const TEST_FILE_WITHOUT_INLINE = path.join(TEST_DIR, 'no-inline.html');

async function setup() {
  await fs.mkdir(TEST_DIR, { recursive: true });

  const htmlWithInline = `
    <html>
      <body>
        <div style="color: red; background: blue;">Test</div>
      </body>
    </html>
  `;

  const htmlWithoutInline = `
    <html>
      <body>
        <div class="no-inline">Test</div>
      </body>
    </html>
  `;

  await fs.writeFile(TEST_FILE_WITH_INLINE, htmlWithInline, 'utf8');
  await fs.writeFile(TEST_FILE_WITHOUT_INLINE, htmlWithoutInline, 'utf8');
}

async function run() {
  await setup();

  const { INLINE_STYLE_REGEX } = require('./index');
  const contentWithInline = await fs.readFile(TEST_FILE_WITH_INLINE, 'utf8');
  const contentWithoutInline = await fs.readFile(TEST_FILE_WITHOUT_INLINE, 'utf8');

  assert.ok(
    INLINE_STYLE_REGEX.test(contentWithInline),
    'Expected INLINE_STYLE_REGEX to match inline styles'
  );

  INLINE_STYLE_REGEX.lastIndex = 0;

  assert.ok(
    !INLINE_STYLE_REGEX.test(contentWithoutInline),
    'Expected INLINE_STYLE_REGEX not to match when there are no inline styles'
  );

  // scanFileForInlineStyles: one entry per line with a style, 1-based line numbers, trimmed text, every match.
  const { scanFileForInlineStyles, getTargetFiles, sweepDirectory } = require('./index');
  const jsx = path.join(TEST_DIR, 'App.jsx');
  await fs.writeFile(jsx, [
    'export default () => (',
    '  <div style={{color: "red"}}>',
    '    <span className="ok" />',
    '    <p style="margin: 0">a</p><b style=\'x: 1\'>b</b>',
    '  </div>);',
  ].join('\n'), 'utf8');
  const hits = await scanFileForInlineStyles(jsx);
  assert.deepStrictEqual(hits.map((h) => h.lineNumber), [2, 4]);
  assert.strictEqual(hits[0].lineText, '<div style={{color: "red"}}>');
  assert.strictEqual(hits[0].filePath, jsx);
  assert.strictEqual(hits[1].matches.length, 2, 'both styles on line 4 are reported');
  assert.deepStrictEqual(hits[0].matches, ['style={{color: "red"}}']);
  assert.deepStrictEqual(hits[1].matches, ['style="margin: 0"', "style='x: 1'"]);
  assert.deepStrictEqual(await scanFileForInlineStyles(TEST_FILE_WITHOUT_INLINE), []);

  // Nested braces: a nested object, a template literal's ${}, and a plain expression each match to their own end.
  const all = (s) => s.match(INLINE_STYLE_REGEX);
  assert.deepStrictEqual(all('<a style={{a: {b: 1}, c: 2}} />'), ['style={{a: {b: 1}, c: 2}}']);
  assert.deepStrictEqual(all('<a style={{...base, width: `${w}px`}}>x</a>'), ['style={{...base, width: `${w}px`}}']);
  assert.deepStrictEqual(all('<a style={s.box} /><b style={{top: 0}} />'), ['style={s.box}', 'style={{top: 0}}']);
  assert.deepStrictEqual(all('<a className={{x: 1}} />'), null);

  // Multiline: one match from style= to its last brace, reported on the line it starts.
  const multi = path.join(TEST_DIR, 'Multi.tsx');
  await fs.writeFile(multi, [
    'const M = () => (',
    '  <div',
    '    style={{',
    '      color: "red",',
    '      margin: {top: 1}.top,',
    '    }}',
    '  >',
    '    <p style="a: b;',
    '      c: d">x</p>',
    '  </div>);',
  ].join('\n'), 'utf8');
  const mh = await scanFileForInlineStyles(multi);
  assert.deepStrictEqual(mh.map((h) => h.lineNumber), [3, 8]);
  assert.deepStrictEqual(mh[0].matches, ['style={{\n      color: "red",\n      margin: {top: 1}.top,\n    }}']);
  assert.strictEqual(mh[0].lineText, 'style={{');
  assert.deepStrictEqual(mh[1].matches, ['style="a: b;\n      c: d"']);
  await assert.rejects(scanFileForInlineStyles(path.join(TEST_DIR, 'missing.html')), /ENOENT/);

  // getTargetFiles + sweepDirectory, run inside a scratch folder: node_modules and dist are ignored,
  // .css is not a target, and the report names the file and line of each inline style.
  const scratch = path.join(TEST_DIR, 'project');
  for (const d of ['src', 'node_modules/pkg', 'dist']) await fs.mkdir(path.join(scratch, d), { recursive: true });
  await fs.writeFile(path.join(scratch, 'src/a.tsx'), 'const A = () => <i style={{top: 1}} />;\n');
  await fs.writeFile(path.join(scratch, 'src/b.css'), 'a { color: red }\n');
  await fs.writeFile(path.join(scratch, 'node_modules/pkg/x.html'), '<p style="a: b">\n');
  await fs.writeFile(path.join(scratch, 'dist/y.html'), '<p style="a: b">\n');
  const cwd = process.cwd();
  const said = [];
  const log = console.log;
  process.chdir(scratch);
  try {
    assert.deepStrictEqual(getTargetFiles(), ['src/a.tsx']);
    assert.deepStrictEqual(getTargetFiles('**/*.css'), ['src/b.css']);
    console.log = (...a) => said.push(a.join(' '));
    await sweepDirectory();
  } finally {
    console.log = log;
    process.chdir(cwd);
  }
  const out = said.join('\n');
  assert.match(out, /Inline styles found in src\/a\.tsx:1/);
  // The whole JSX style, both closing braces (1.0.10 cut it one brace short: style={{top: 1}).
  assert.match(out, /Matches: style=\{\{top: 1\}\}(?!\})/);
  assert.doesNotMatch(out, /No inline styles detected/);

  // A clean project says so; an empty one says nothing was found to sweep.
  await fs.rm(path.join(scratch, 'src/a.tsx'));
  await fs.writeFile(path.join(scratch, 'src/c.html'), '<p class="x">\n');
  said.length = 0;
  process.chdir(scratch);
  try { console.log = (...a) => said.push(a.join(' ')); await sweepDirectory(); } finally { console.log = log; process.chdir(cwd); }
  assert.match(said.join('\n'), /No inline styles detected/);
  await fs.rm(path.join(scratch, 'src/c.html'));
  said.length = 0;
  process.chdir(scratch);
  try { console.log = (...a) => said.push(a.join(' ')); await sweepDirectory(); } finally { console.log = log; process.chdir(cwd); }
  assert.match(said.join('\n'), /No files found to sweep/);

  await fs.rm(TEST_DIR, { recursive: true, force: true });
  console.log('All tests passed');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});

