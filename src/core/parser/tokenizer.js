export class Tokenizer {
  constructor(code) {
    this.code = code;
    this.tokens = [];
  }

  tokenize() {
    // Matches: keywords, quoted strings, words, and the dot (.)
    const regex = /create|with|"[^"]*"|\w+|\./g;
    let m;
    while ((m = regex.exec(this.code)) !== null) {
      let value = m[0];
      let type = 'word';

      if (value === 'create') type = 'keyword';
      else if (value === 'with') type = 'operator';
      else if (value === '.') type = 'terminator';
      else if (value.startsWith('"')) {
        type = 'string';
        value = value.replace(/"/g, ''); 
      }
      
      this.tokens.push({ type, value });
    }
    return this.tokens;
  }
}