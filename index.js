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
const INLINE_STYLE_REGEX = new RegExp(`style=(?:"[^"]+"|'[^']+'|${braces(4)})`, 'g');
const DEFAULT_GLOB_PATTERN = '**/*.{html,jsx,tsx}';
const DEFAULT_IGNORE = ['node_modules/**', 'dist/**'];

function getTargetFiles(pattern = DEFAULT_GLOB_PATTERN, ignore = DEFAULT_IGNORE) {
  return glob.sync(pattern, { ignore });
}

async function scanFileForInlineStyles(filePath, inlineStyleRegex = INLINE_STYLE_REGEX) {
  const content = await fs.readFile(filePath, 'utf8');
  const lines = content.split('\n');
  const byLine = new Map();
  // The whole file, not line by line, so a style that spans lines is one match, reported on its first line.
  const re = new RegExp(inlineStyleRegex.source, inlineStyleRegex.flags.replace('g', '') + 'g');
  for (const m of content.matchAll(re)) {
    const lineNumber = content.slice(0, m.index).split('\n').length;
    if (!byLine.has(lineNumber)) {
      byLine.set(lineNumber, { filePath, lineNumber, lineText: lines[lineNumber - 1].trim(), matches: [] });
    }
    byLine.get(lineNumber).matches.push(m[0]);
  }
  return [...byLine.values()];
}

async function sweepDirectory() {
  try {
    console.log(chalk.blue('Sweeping for inline styles...'));

    const files = getTargetFiles();

    if (files.length === 0) {
      console.log(chalk.yellow('No files found to sweep.'));
      return;
    }

    let hasInlineStyles = false;

    for (const file of files) {
      try {
        const matchesForFile = await scanFileForInlineStyles(file);

        matchesForFile.forEach(({ filePath, lineNumber, lineText, matches }) => {
          hasInlineStyles = true;
          console.log(chalk.red(`\nInline styles found in ${filePath}:${lineNumber}`));
          console.log(chalk.gray(lineText));
          console.log(chalk.yellow(`Matches: ${matches.join(', ')}`));
        });
      } catch (fileError) {
        console.error(chalk.red(`Error reading file ${file}:`), fileError.message);
      }
    }

    if (!hasInlineStyles) {
      console.log(chalk.green('No inline styles detected!'));
    }
  } catch (error) {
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
program
  .command('start')
  .description('Sweep the current directory for inline styles')
  .action(sweepDirectory);

if (require.main === module) {
  program.parse(process.argv);

  // Show help if no command is provided
  if (!process.argv.slice(2).length) {
    program.outputHelp();
  }
}