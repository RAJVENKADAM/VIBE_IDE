import { Tokenizer } from './parser/tokenizer';
import { Parser } from './parser/parser';
import { generateHTML } from './generator/htmlGenerator';
import { generatePython } from './generator/pythonGenerator';

export function transpileDSL(code, target = 'html') {
  try {
    // 1. Get Tokens
    const tokenizer = new Tokenizer(code);
    const tokens = tokenizer.tokenize();

    // 2. Get Blueprint (AST)
    const parser = new Parser(tokens);
    const ast = parser.parse();

    // 3. Run Generators
    const web = generateHTML(ast);
    const python = generatePython(ast);

    return {
      ast: ast,
      python: python,
      outputFiles: {
        '.html': `<!DOCTYPE html><html><head><link rel="stylesheet" href="style.css"></head><body>${web.html}</body></html>`,
        '.css': web.css,
        '.js': ''
      }
    };
  } catch (error) {
    console.error("Transpilation failed:", error);
    return { ast: { type: "Error", body: [] }, outputFiles: {} };
  }
}