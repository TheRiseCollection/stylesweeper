const path = require('path');
// Determine mode dynamically based on the environment
const mode = process.env.NODE_ENV === 'production' ? 'production' : 'none';
/** @type {import('webpack').Configuration} */
const extensionConfig = {
  target: 'node', // VS Code extensions run in Node.js-context
  mode: mode, // Set the mode to 'production' or 'none' based on environment
  entry: './src/extension.ts', // the entry point of this extension
  output: {
    path: path.resolve(__dirname, 'dist'), // Output folder
    filename: 'extension.js', // The bundled output file
    libraryTarget: 'commonjs2' // For VS Code extension compatibility
  },
  externals: {
    vscode: 'commonjs vscode', // Exclude vscode module
  },
  resolve: {
    extensions: ['.ts', '.js'] // Resolve .ts and .js files
  },
  module: {
    rules: [
      {
        test: /\.ts$/, // Process TypeScript files
        exclude: /node_modules/,
        use: [
          {
            loader: 'ts-loader', // Use ts-loader to transpile TypeScript
          }
        ]
      }
    ]
  },
  devtool: mode === 'production' ? 'source-map' : 'nosources-source-map', // Use source maps in production
  infrastructureLogging: {
    level: 'log', // Enable logging for problem matchers
  },
};
module.exports = [extensionConfig];