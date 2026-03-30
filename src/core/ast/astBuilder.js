export function buildAST(tokens) {
  const ast = { type: 'Program', target: 'html', body: [] }; // Default to html
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];
    const val = token.value.toLowerCase();

    // 1. Handle "use [language]"
    if (val === 'use' && tokens[i + 1]) {
      ast.target = tokens[i + 1].value.toLowerCase();
      i += 2;
      continue;
    }

    // 2. Handle "create [element] [content]"
    if (val === 'create') {
      const node = { type: 'CreateStatement', element: '', content: '', props: {} };
      i++; 
      if (tokens[i]) node.element = tokens[i].value.toLowerCase();
      i++;
      if (tokens[i]) node.content = tokens[i].value;
      
      ast.body.push(node);
    }
    i++;
  }
  return ast;
}

