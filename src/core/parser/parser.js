export class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  parse() {
    const ast = { type: 'Program', body: [] };
    while (this.pos < this.tokens.length) {
      const node = this.parseCommand();
      if (node) ast.body.push(node);
      else this.pos++; // Skip unknown tokens
    }
    return ast;
  }

  parseCommand() {
    let token = this.tokens[this.pos];
    
    // Look for: create [type] "[content]"
    if (token && token.type === 'keyword' && token.value === 'create') {
      this.pos++;
      const elementType = this.tokens[this.pos++]?.value;
      const content = this.tokens[this.pos++]?.value;
      const styles = {};

      // Look for: with [prop] "[val]" [prop] "[val]" ...
      if (this.pos < this.tokens.length && this.tokens[this.pos].value === 'with') {
        this.pos++;
        while (this.pos < this.tokens.length && this.tokens[this.pos].type !== 'terminator') {
          const key = this.tokens[this.pos++]?.value;
          const val = this.tokens[this.pos++]?.value;
          if (key && val) styles[key] = val;
        }
      }

      // Consume the terminator (.)
      if (this.pos < this.tokens.length && this.tokens[this.pos].type === 'terminator') {
        this.pos++;
      }

      return { type: 'CreateElement', elementType, content, styles };
    }
    return null;
  }
}