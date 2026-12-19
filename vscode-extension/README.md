# Style Sweeper for VS Code

**Move the inline styles in a JSX or TSX file into a stylesheet, from one command.**

Open a `.jsx` or `.tsx` file and run **Run Style Sweeper** from the Command Palette. The extension finds every `style={{ ... }}`, asks whether to create a new CSS file or append to one in a `style-sweeper/` folder, asks you to name a class for each style and confirm it, moves the style into that class, swaps the inline style for the class name, and adds the CSS import at the top of the file.

It is not on the VS Code Marketplace. To run it from source:

```
cd vscode-extension
npm ci
npm run compile
```

Then open this folder in VS Code and start the **Run Extension** launch config.

## Tests

```
npm run lint
npx tsc --noEmit -p .
npm run package
node --test test-node/*.test.js   # drives dist/extension.js through a stub vscode
```

`npm test` runs `vscode-test`, which downloads VS Code; CI runs the stub tests instead.

The command line tool that finds inline styles across a whole project is the `stylesweeper` npm package at the root of this repo.
