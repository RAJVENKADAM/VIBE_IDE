export function generateHTML(ast) {
  let html = "";
  let css = "body { font-family: 'Segoe UI', sans-serif; display: flex; flex-direction: column; gap: 15px; padding: 20px; }\n";

  ast.body.forEach((node, i) => {
    const id = `vibe-${node.elementType}-${i}`;
    
    // 1. Element Mapping
    const tagMap = { title: 'h1', text: 'p', button: 'button' };
    const tag = tagMap[node.elementType] || 'div';
    html += `<${tag} id="${id}">${node.content}</${tag}>\n`;

    // 2. Style Mapping
    if (Object.keys(node.styles).length > 0) {
      css += `#${id} {\n`;
      const styleMap = { 
        color: 'color', bg: 'background-color', fontsize: 'font-size', 
        weight: 'font-weight', padding: 'padding', align: 'text-align' 
      };

      for (let [key, val] of Object.entries(node.styles)) {
        const prop = styleMap[key];
        if (prop) css += `  ${prop}: ${val};\n`;
      }
      css += `}\n`;
    }
  });

  return { html, css };
}