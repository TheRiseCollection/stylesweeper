#!/usr/bin/env node
const { program } = require('commander');
const glob = require('glob');
const fs = require('fs').promises;
const chalk = require('chalk');

// A {...} group with up to `depth` levels of braces inside it, newlines included.
function braces(depth) {
  let group = '\\{[^{}]*\\}';
  for (let i = 1; i < depth; i++) group = `\\{(?:[^{}]|${group})*\\}`;
  return group;
}

// style="..." and style='...' (HTML), or style={...} (JSX) up to its own closing brace: style={{color: c}},
// style={{...base, a: `${x}px`}}, style={s.box}. Matches may span lines.
// ponytail: 4 brace levels (expression, object, one nested object, one ${} in it) and braces inside JSX
// strings are counted; a brace-balancing scanner if real code needs more.
const INLINE_STYLE_REGEX = new RegExp(`(?<![\\w-])style=(?:"[^"]+"|'[^']+'|${braces(4)})`, 'g');
const DEFAULT_GLOB_PATTERN = '**/*.{html,jsx,tsx}';
const DEFAULT_IGNORE = ['**/node_modules/**', '**/dist/**'];
// <!-- -->, {/* */}, and /* */ or // that start a line. Not every /* or //: they also sit in globs and URLs.
const COMMENT_REGEX = /<!--[\s\S]*?-->|\{\s*\/\*[\s\S]*?\*\/\s*\}|^[ \t]*\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gm;

function getTargetFiles(pattern = DEFAULT_GLOB_PATTERN, ignore = DEFAULT_IGNORE) {
  return glob.sync(pattern, { ignore });
}

async function scanFileForInlineStyles(filePath, inlineStyleRegex = INLINE_STYLE_REGEX) {
  const content = await fs.readFile(filePath, 'utf8');
  const lines = content.split('\n');
  const byLine = new Map();
  // The whole file, not line by line, so a style that spans lines is one match, reported on its first line.
  const re = new RegExp(inlineStyleRegex.source, inlineStyleRegex.flags.replace('g', '') + 'g');
  // Comments become spaces, so every other position stays the same.
  const code = content.replace(COMMENT_REGEX, (c) => c.replace(/[^\n]/g, ' '));
  for (const m of code.matchAll(re)) {
    const lineNumber = content.slice(0, m.index).split('\n').length;
    if (!byLine.has(lineNumber)) {
      byLine.set(lineNumber, { filePath, lineNumber, lineText: lines[lineNumber - 1].trim(), matches: [] });
    }
    byLine.get(lineNumber).matches.push(m[0]);
  }
  return [...byLine.values()];
}

// fail: exit with code 1 on an inline style, or on a file that could not be checked, so a build can stop on it.
// Code 2 when there was nothing to check, as in the wrong folder.
async function sweepDirectory({ fail = false } = {}) {
  try {
    console.log(chalk.blue('Sweeping for inline styles...'));

    const files = getTargetFiles();

    if (files.length === 0) {
      if (fail) process.exitCode = 2;
      console.log(chalk.yellow('No files found to sweep.'));
      return;
    }

    let hasInlineStyles = false;

    for (const file of files) {
      try {
        const matchesForFile = await scanFileForInlineStyles(file);

        matchesForFile.forEach(({ filePath, lineNumber, lineText, matches }) => {
          hasInlineStyles = true;
          if (fail) process.exitCode = 1;
          console.log(chalk.red(`\nInline styles found in ${filePath}:${lineNumber}`));
          console.log(chalk.gray(lineText));
          console.log(chalk.yellow(`Matches: ${matches.join(', ')}`));
        });
      } catch (fileError) {
        if (fail) process.exitCode = 1;
        console.error(chalk.red(`Error reading file ${file}:`), fileError.message);
      }
    }

    if (!hasInlineStyles) {
      console.log(chalk.green('No inline styles detected!'));
    }
  } catch (error) {
    if (fail) process.exitCode = 1;
    console.error(chalk.red('Error sweeping directory:'), error.message);
  }
}

module.exports = {
  INLINE_STYLE_REGEX,
  getTargetFiles,
  scanFileForInlineStyles,
  sweepDirectory,
};

// Set up CLI command
program.version(require('./package.json').version);
program
  .command('start')
  .description('Sweep the current directory for inline styles')
  .option('--fail', 'exit with code 1 when inline styles are found, 2 when there is no file to check (for builds and CI)')
  .action((options) => sweepDirectory(options));

if (require.main === module) {
  program.parse(process.argv);

  // Show help if no command is provided
  if (!process.argv.slice(2).length) {
    program.outputHelp();
  }
}