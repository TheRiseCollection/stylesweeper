import * as vscode from 'vscode';
import * as path from 'path';
export function activate(context: vscode.ExtensionContext) {
    console.log('Style Sweeper is now active!');
    let disposable = vscode.commands.registerCommand('styleSweeper.run', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('No active editor found!');
            return;
        }
        const document = editor.document;
        // Ensure the file is a JSX or TSX file
        if (!document.fileName.endsWith('.jsx') && !document.fileName.endsWith('.tsx')) {
            vscode.window.showErrorMessage('Style Sweeper only works with JSX or TSX files!');
            return;
        }
        const text = document.getText();
        const regex = /style=\{\s*{([^}]*)}\s*}/g;
        let match;
        const inlineStyles: { range: vscode.Range; style: string }[] = [];
        // Find all inline styles using regex
        while ((match = regex.exec(text)) !== null) {
            const startPos = document.positionAt(match.index);
            const endPos = document.positionAt(match.index + match[0].length);
            inlineStyles.push({ range: new vscode.Range(startPos, endPos), style: match[1] });
        }
        if (inlineStyles.length === 0) {
            vscode.window.showInformationMessage('No inline styles found!');
            return;
        }
        // Ask the user if they want to append to an existing CSS file or create a new one
        const cssOption = await vscode.window.showQuickPick(
            ['Append to Existing CSS', 'Create New CSS File'],
            {
                placeHolder: 'Would you like to append styles to an existing CSS file or create a new one?'
            }
        );
        // If user cancels, exit the process
        if (!cssOption) {
            vscode.window.showWarningMessage('Action canceled by user.');
            return;
        }
        let cssFilePath = '';
        if (cssOption === 'Append to Existing CSS') {
            // Offer the user the option to select an existing CSS file
            const cssFiles = await vscode.workspace.findFiles('**/style-sweeper/*.css');
            if (cssFiles.length === 0) {
                vscode.window.showErrorMessage('No CSS files found to append to.');
                return;
            }
            const selectedCssFile = await vscode.window.showQuickPick(cssFiles.map(file => file.fsPath), {
                placeHolder: 'Select an existing CSS file to append styles to'
            });
            if (selectedCssFile) {
                cssFilePath = selectedCssFile;
            } else {
                vscode.window.showWarningMessage('Action canceled by user.');
                return;
            }
        } else if (cssOption === 'Create New CSS File') {
            // Get the file name and generate the corresponding CSS file name
            const baseFileName = path.basename(document.fileName).replace(/\.(jsx|tsx)$/, ''); // the file's own name, not its full path (11-28-2026)
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
            if (!workspaceFolder) {
                vscode.window.showErrorMessage('No workspace folder found.');
                return;
            }
            // Create the path for the style-sweeper folder and ensure it exists
            const cssFolderPath = path.join(workspaceFolder, 'style-sweeper');
            await ensureDirectoryExists(cssFolderPath);
            // Generate the CSS file path with the same name as the JSX/TSX file but with .css extension
            cssFilePath = path.join(cssFolderPath, `${baseFileName}.css`);
            // Log to verify path
            console.log(`CSS File Path: ${cssFilePath}`);
            // Ensure the CSS file is created (check if it already exists)
            try {
                const exists = await fileExists(cssFilePath);
                if (!exists) {
                    console.log('Creating new CSS file...');
                    await vscode.workspace.fs.writeFile(vscode.Uri.file(cssFilePath), Buffer.from('')); // Create an empty file
                    console.log('CSS file created successfully.');
                }
            } catch (err) {
                console.error('Failed to create CSS file:', err);
                vscode.window.showErrorMessage('Failed to create a new CSS file.');
                return;
            }
        }
        // After getting the CSS file path, start replacing the inline styles
        const cssContent = await replaceInlineStyles(inlineStyles, document, cssFilePath);
        if (cssContent) {
            // If CSS content was generated, add it to the file
            await addCssRule(cssContent, cssFilePath);
            vscode.window.showInformationMessage('Inline styles replaced and added to the CSS file.');
            // Import the CSS file in the JSX/TSX file
            await addCssImport(document, cssFilePath);
        }
    });
    context.subscriptions.push(disposable);
}
// Ensure a directory exists, if not, create it
async function ensureDirectoryExists(directoryPath: string) {
    try {
        const stat = await vscode.workspace.fs.stat(vscode.Uri.file(directoryPath));
        if (stat.type !== vscode.FileType.Directory) {
            throw new Error('Path exists but is not a directory');
        }
    } catch (error) {
        // Directory doesn't exist, so create it
        console.log(`Creating directory: ${directoryPath}`);
        await vscode.workspace.fs.createDirectory(vscode.Uri.file(directoryPath));
    }
}
// Replace inline styles with classes and generate CSS rules
async function replaceInlineStyles(inlineStyles: { range: vscode.Range; style: string }[], document: vscode.TextDocument, cssFilePath: string) {
    let cssContent = '';
    const editor = vscode.window.activeTextEditor;
    // Process each inline style and replace it with a class
    for (const inlineStyle of inlineStyles) {
        const className = await vscode.window.showInputBox({
            prompt: `Enter a name for the CSS class to replace: ${inlineStyle.style}`,
            placeHolder: 'e.g., my-class',
            validateInput: (input) => input.trim() === '' ? 'Class name cannot be empty.' : null,
        });
        if (!className) {
            vscode.window.showWarningMessage('Action canceled by user.');
            return '';
        }
        const confirm1 = await vscode.window.showQuickPick(['Yes', 'No'], {
            placeHolder: `Replace inline style "${inlineStyle.style}" with class "${className}"?`,
        });
        if (confirm1 !== 'Yes') {
            vscode.window.showWarningMessage('Action canceled by user.');
            return '';
        }
        const confirm2 = await vscode.window.showQuickPick(['Yes', 'No'], {
            placeHolder: 'Are you absolutely sure?',
        });
        if (confirm2 !== 'Yes') {
            vscode.window.showWarningMessage('Action canceled by user.');
            return '';
        }
        // Replace the inline style with the class in the document
        await editor?.edit((editBuilder) => {
            editBuilder.replace(inlineStyle.range, `${/\.(jsx|tsx)$/.test(document.fileName) ? 'className' : 'class'}="${className}"`); // JSX needs className
        });
        // Format and append the CSS rule to the CSS content string
        cssContent += formatCssRule(className, inlineStyle.style);
    }
    return cssContent;
}
// Function to format the CSS rule properly
function formatCssRule(className: string, style: string) {
    const formattedStyle = style
        .split(';')
        .map(rule => rule.trim())
        .filter(rule => rule.length > 0)
        .join('; ') + ';'; // Ensure the CSS ends with a semicolon
    return `.${className} { ${formattedStyle} }\n`;
}
// Add the generated CSS rule to the file
async function addCssRule(cssContent: string, cssFilePath: string) {
  try {
      const exists = await fileExists(cssFilePath);
      let newContent = cssContent;
      if (exists) {
          // File exists, read the current content of the CSS file
          const currentContent = await vscode.workspace.fs.readFile(vscode.Uri.file(cssFilePath));
          // Convert the current content to a string and append the new CSS content
          const currentContentStr = currentContent.toString();
          // Append the new content to the current content (if not already appended)
          newContent = currentContentStr + '\n' + cssContent;
      }
      // Write the combined content (existing + new) back to the file
      await vscode.workspace.fs.writeFile(vscode.Uri.file(cssFilePath), Buffer.from(newContent));
      console.log('CSS successfully added to the file!');
  } catch (error) {
      console.error('Failed to write CSS to the file:', error);
      vscode.window.showErrorMessage('Failed to write CSS to the file.');
  }
}







// Add import statement to the top of the JSX/TSX file for the CSS
async function addCssImport(document: vscode.TextDocument, cssFilePath: string) {
    const editor = vscode.window.activeTextEditor;
    const importLine = `import './style-sweeper/${path.basename(cssFilePath)}';\n`;
    // Add the import statement at the top of the file if it doesn't already exist
    const firstLine = document.lineAt(0).text;
    if (!firstLine.startsWith('import')) {
        await editor?.edit((editBuilder) => {
            editBuilder.insert(new vscode.Position(0, 0), importLine);
        });
    }
}
// Check if the file exists
async function fileExists(filePath: string): Promise<boolean> {
    try {
        await vscode.workspace.fs.stat(vscode.Uri.file(filePath));
        return true;
    } catch (err) {
        return false;
    }
}
export function deactivate() {
    console.log('Style Sweeper is deactivated.');
}