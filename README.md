<img src="https://cdn.jsdelivr.net/npm/stylesweeper/assets/social-preview.png" alt="stylesweeper: find inline styles in your HTML, JSX and TSX">

# stylesweeper

**Every inline style in your project, with the file and line it's on.**

styleSweeper scans your `.html`, `.jsx` and `.tsx` files for inline `style` attributes and basic CSS-in-JS style patterns, so you can move them into stylesheets or shared style modules. More on the [styleSweeper portfolio page](https://www.therisecollection.co/portfolio/stylesweeper).

```
npm install -g stylesweeper
sweep start            # from your project root
```

## Features

- **Sweep command**: Detects inline styles in your project directory with the `sweep start` command.
- **Detailed output**: Shows file names, line numbers, and matching inline style code.
- **Simple CLI**: Lightweight and easy to integrate into any workflow.

## Usage

From the root of your project:

```bash
sweep start
```

To stop a build when an inline style is found, add `--fail`: it exits with code 1, or with code 2 when there is no file to check.

```bash
sweep start --fail
```

`sweep start` will:

- Scan `**/*.{html,jsx,tsx}` in the current directory
- Ignore common build and dependency folders like `node_modules` and `dist`
- Print any detected inline styles, including:
  - The file path
  - The line number
  - The full line of code
  - The matching `style` snippet(s)

### Example output

```text
Sweeping for inline styles...

Inline styles found in src/components/Button.jsx:12
<button style={{ color: 'red', padding: 8 }}>Click me</button>
Matches: style={{ color: 'red', padding: 8 }}
```

If no inline styles are found:

```text
Sweeping for inline styles...
No inline styles detected!
```

## When to use styleSweeper

Use `styleSweeper` when you want to:

- Enforce a **“no inline styles”** rule in your projects
- Gradually migrate inline styles into CSS modules, Tailwind, or design system components
- Quickly audit a new or legacy codebase for inline styling practices

## Development

```
npm install
node index.js               # run against the current directory
npm test                    # node test.js
```

`tmp-test/` is scratch for the test run and is not tracked. Run the tool against a
real project before publishing: the failure that matters is a false positive, because
a tool that flags lines that are not inline styles gets used exactly once.

## Decisions of record

* **It reports; it does not delete.** styleSweeper prints the inline styles it finds and
  stops there. Moving a style into a stylesheet is a judgment call a regex cannot
  make, so the edit stays with a person.

* **`glob` and nothing heavier.** No PostCSS pipeline, no AST parse of the whole
  project. The tool stays fast enough to run on every commit, which is what makes it
  worth running at all.

* **A finding is a question, not a verdict.** The output is a starting list for a
  human, not a list of things to change blindly.

## VS Code extension

`vscode-extension/` holds Style Sweeper for VS Code, which moves the inline styles in one JSX or TSX file into a stylesheet, asking you to name and confirm each class. It is not on the Marketplace; [its README](vscode-extension/README.md) says how to run it from source.

## License

ISC © Joshua Paulsen / THE RISE COLLECTION
