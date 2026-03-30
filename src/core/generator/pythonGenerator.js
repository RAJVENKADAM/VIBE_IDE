export function generatePython(ast) {
  let py = "import tkinter as tk\nroot = tk.Tk()\nroot.title('Vibe App')\n\n";

  ast.body.forEach(node => {
    if (node.elementType === 'title' || node.elementType === 'text') {
      py += `label = tk.Label(root, text='${node.content}')\n`;
      if (node.styles.color) py += `label.config(fg='${node.styles.color}')\n`;
      if (node.styles.fontsize) py += `label.config(font=("Arial", ${parseInt(node.styles.fontsize)}))\n`;
      py += `label.pack(pady=10)\n`;
    }
    if (node.elementType === 'button') {
      py += `btn = tk.Button(root, text='${node.content}')\n`;
      if (node.styles.bg) py += `btn.config(bg='${node.styles.bg}')\n`;
      py += `btn.pack(pady=5)\n`;
    }
  });

  py += "\nroot.mainloop()";
  return py;
}