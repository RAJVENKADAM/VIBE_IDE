import React, { useState, useEffect, useRef, useCallback } from "react";
import Editor from "@monaco-editor/react";
import { transpileDSL } from "./core/engine"; 
import { 
  html as beautifyHtml, 
  css as beautifyCss, 
  js as beautifyJs 
} from "js-beautify";
export default function App() {
  const [projectPath, setProjectPath] = useState(null);
  const [projectName, setProjectName] = useState("");
  const [fileTree, setFileTree] = useState([]);
  const [activeFile, setActiveFile] = useState({ path: '', name: '', isVibe: false });
  const [expandedFolders, setExpandedFolders] = useState({});
  
  const [vibeCode, setVibeCode] = useState("");
  const [inspectionCode, setInspectionCode] = useState(""); 
  const [ast, setAst] = useState({ type: "Program", body: [], target: 'html' });
  const [previewUrl, setPreviewUrl] = useState("");
  
  const [selectedLanguage, setSelectedLanguage] = useState('html'); 
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('editor');
  const [layout, setLayout] = useState({ left: 20, right: 28 });
  const containerRef = useRef(null);
  const isResizing = useRef(null);

  // --- 1. PROJECT LOADING ---
  const handleOpenFolder = async () => {
    const res = await window.electronAPI.openProject();
    if (!res) return;
    await window.electronAPI.initProject(res.projectPath);
    
    const name = res.projectPath.split(/[\\/]/).pop();
    setProjectName(name);
    setProjectPath(res.projectPath);
    
    setExpandedFolders({ [res.projectPath]: true, 'VIBE': true, 'APP': true });
    refreshSidebar(res.projectPath);
  };

  const refreshSidebar = async (path) => {
    const rawTree = await window.electronAPI.readFolder(path);
    const filtered = rawTree.filter(node => node.name === 'APP' || node.name === 'VIBE');
    setFileTree(filtered);
  };

  const onFileClick = async (node) => {
    if (node.isDirectory) {
      setExpandedFolders(prev => ({ ...prev, [node.path]: !prev[node.path] }));
      return;
    }

    const content = await window.electronAPI.readFile(node.path);
    const name = node.name.toLowerCase();
    const options = { indent_size: 2 };

    if (name.endsWith('.vibe')) {
      // Switch Editor to this file
      setActiveFile({ path: node.path, name: node.name, isVibe: true });
      setVibeCode(content || "");
      
      // Update Inspection with current transpilation
      const result = transpileDSL(content, selectedLanguage);
      const rawHtml = result.outputFiles?.['.html'] || "";
      setInspectionCode(beautifyHtml(rawHtml, { ...options, indent_inner_html: true }));
    } else {
      // Just update the inspection panel, don't change the Editor's vibeCode
      setActiveFile({ path: node.path, name: node.name, isVibe: false });
      
      let formatted = content || "";
      if (name.endsWith('.html')) formatted = beautifyHtml(content, { ...options, indent_inner_html: true });
      if (name.endsWith('.css'))  formatted = beautifyCss(content, options);
      if (name.endsWith('.js'))   formatted = beautifyJs(content, options);
      
      setInspectionCode(formatted);
    }
  };
  // --- 2. TRANSPILE & SAVE LOGIC ---
  // --- 2. TRANSPILE & SAVE LOGIC ---
  useEffect(() => {
    if (!projectPath || !activeFile.path || !activeFile.isVibe) return;

    const timeout = setTimeout(async () => {
      let targetMode = selectedLanguage; 
      const modeMatch = vibeCode.match(/^use\s+(python|html)/i);
      if (modeMatch && !selectedLanguage) {
          targetMode = modeMatch[1].toLowerCase();
      }

      const result = transpileDSL(vibeCode, targetMode);
      setAst(result.ast || { type: "Program", body: [], target: targetMode });

      await window.electronAPI.saveFile({ filePath: activeFile.path, content: vibeCode });

      const pathSeparator = activeFile.path.includes('\\') ? '\\' : '/';
      const root = activeFile.path.substring(0, activeFile.path.lastIndexOf(pathSeparator + 'VIBE'));
      const appPath = `${root}${pathSeparator}APP`;
      const baseName = activeFile.name.replace('.vibe', '');

      if (targetMode === 'python') {
        if (result.python) {
          await window.electronAPI.saveFile({ filePath: `${appPath}${pathSeparator}${baseName}.py`, content: result.python });
          setInspectionCode(result.python); // Python is usually already formatted
          await window.electronAPI.deleteFile(`${appPath}${pathSeparator}${baseName}.html`);
          await window.electronAPI.deleteFile(`${appPath}${pathSeparator}${baseName}.css`);
          await window.electronAPI.deleteFile(`${appPath}${pathSeparator}${baseName}.js`);
        }
      } else {
        const outputs = result.outputFiles || {};
        
        for (const [ext, content] of Object.entries(outputs)) {
          if (content && content.trim()) {
            await window.electronAPI.saveFile({ filePath: `${appPath}${pathSeparator}${baseName}${ext}`, content: content });
          }
        }
        
        await window.electronAPI.deleteFile(`${appPath}${pathSeparator}${baseName}.py`);

        // --- IMPROVED BEAUTIFY LOGIC FOR INSPECTION ---
        const options = { indent_size: 2, preserve_newlines: true };
        let finalInspection = "";

        if (outputs['.html']) {
          finalInspection = beautifyHtml(outputs['.html'], { ...options, indent_inner_html: true });
        } else if (outputs['.css']) {
          finalInspection = beautifyCss(outputs['.css'], options);
        } else if (outputs['.js']) {
          finalInspection = beautifyJs(outputs['.js'], options);
        }

        setInspectionCode(finalInspection);

        // --- PREVIEW LOGIC ---
        let previewHtml = outputs['.html'] || '';
        if (outputs['.css']) {
          previewHtml = previewHtml.replace('</head>', `<style>${outputs['.css']}</style></head>`);
        }
        if (outputs['.js']) {
          previewHtml = previewHtml.replace('</body>', `<script>${outputs['.js']}</script></body>`);
        }
        
        const blob = new Blob([previewHtml], { type: 'text/html' });
        setPreviewUrl(URL.createObjectURL(blob));
      }
      refreshSidebar(projectPath);
    }, 700);

    return () => clearTimeout(timeout);
  }, [vibeCode, activeFile.path, projectPath, selectedLanguage]);

  // --- 3. UI RENDER HELPERS ---
  const onMouseMove = useCallback((e) => {
    if (!isResizing.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const percent = ((e.clientX - rect.left) / rect.width) * 100;
    setLayout(prev => isResizing.current === "left" 
      ? { ...prev, left: Math.min(Math.max(percent, 10), 30) } 
      : { ...prev, right: Math.min(Math.max(100 - percent, 15), 40) }
    );
  }, []);

  useEffect(() => {
    const up = () => { isResizing.current = null; };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", up);
    return () => { 
      window.removeEventListener("mousemove", onMouseMove); 
      window.removeEventListener("mouseup", up); 
    };
  }, [onMouseMove]);

  const getIconClass = (node) => {
    if (node.isDirectory) return expandedFolders[node.path] ? 'folder-open' : 'folder-closed';
    const name = node.name.toLowerCase();
    if (name.endsWith('.vibe')) return 'logo-vibe';
    if (name.endsWith('.html')) return 'logo-html';
    if (name.endsWith('.css')) return 'logo-css';
    if (name.endsWith('.js')) return 'logo-js';
    if (name.endsWith('.py')) return 'logo-py';
    return 'logo-file';
  };

  const renderTree = (nodes) => (
    <div className="tree-group">
      {nodes.map(node => (
        <div key={node.path} className="tree-node">
          <div className={`file-item ${activeFile.path === node.path ? "active" : ""}`} onClick={() => onFileClick(node)}>
            <div className={`file-icon ${getIconClass(node)}`}></div>
            <span className="name">{node.name}</span>
          </div>
          {node.isDirectory && expandedFolders[node.path] && node.children && (
            <div className="tree-children">{renderTree(node.children)}</div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div ref={containerRef} className="app-container">
      <style>{modernThemeCSS}</style>

      <div className="top-menu">
        <div className="menu-brand">VIBE-IDE</div>
        <div className="project-path-display">{projectPath || "Waiting for project..."}</div>
      </div>

      <div className="side-panel left" style={{ width: `${layout.left}%` }}>
        <div className="panel-label">Explorer</div>
        {!projectPath ? (
          <div className="empty-state">
            <button className="btn-main" onClick={handleOpenFolder}>Open Project</button>
          </div>
        ) : (
          <div className="file-tree">
            <div className="tree-node root-folder">
              <div className={`file-item`} onClick={() => setExpandedFolders(p => ({...p, [projectPath]: !p[projectPath]}))}>
                <div className={`file-icon ${expandedFolders[projectPath] ? 'folder-open' : 'folder-closed'}`}></div>
                <span className="name project-title">{projectName}</span>
              </div>
              {expandedFolders[projectPath] && (
                <div className="tree-children">
                  {renderTree(fileTree)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="resizer" onMouseDown={() => isResizing.current = "left"} />

      <div className="main-panel" style={{ width: `${100 - layout.left - layout.right}%` }}>
        <div className="tab-header">
          <div className="tabs-left">
            <div className={`tab ${activeTab === 'editor' ? 'active' : ''}`} onClick={() => setActiveTab('editor')}>Editor</div>
            <div className={`tab ${activeTab === 'preview' ? 'active' : ''}`} onClick={() => setActiveTab('preview')}>Live Preview</div>
          </div>
          <div className="lang-selector-container">
            <button className="lang-btn" onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}>
              Target: <strong>{selectedLanguage.toUpperCase()}</strong>
            </button>
            {isLangMenuOpen && (
              <div className="lang-dropdown">
                <div className="lang-option" onClick={() => { setSelectedLanguage('html'); setIsLangMenuOpen(false); }}>HTML / JS / CSS</div>
                <div className="lang-option" onClick={() => { setSelectedLanguage('python'); setIsLangMenuOpen(false); }}>Python (Tkinter)</div>
              </div>
            )}
          </div>
        </div>
        
        <div className="tab-content">
          {activeTab === 'editor' ? (
  <div className="editor-container" style={{ position: 'relative', height: '100%' }}>
    {/* The Editor is always there, but we "freeze" it or cover it */}
    <Editor 
  theme="vs-dark"
  language="markdown"
  value={vibeCode}
  onChange={setVibeCode}
  options={{
    automaticLayout: true, // Forces editor to recalculate when window/div sizes change
    fontFamily: "'JetBrains Mono', monospace", // Use a Monospace font (crucial!)
    fontSize: 14,
    letterSpacing: 0, // Ensure no extra spacing is confusing the cursor
    fontLigatures: true
  }}
/>
  </div>
          ) : (
            <div className="preview-container">
              {ast.target === 'python' ? (
                <div className="no-preview">
                  <div className="big-py-logo"></div>
                  <p>Python Preview not supported here.</p>
                </div>
              ) : (
                <iframe className="preview-frame" src={previewUrl} title="Live Preview" />
              )}
            </div>
          )}
        </div>
      </div>

      <div className="resizer" onMouseDown={() => isResizing.current = "right"} />

      <div className="side-panel right" style={{ width: `${layout.right}%` }}>
        <div className="panel-label">AST Output</div>
        <div className="ast-section">
          <Editor theme="vs-dark" language="json" value={JSON.stringify(ast, null, 2)} options={{ readOnly: true, minimap: { enabled: false }, fontSize: 11, automaticLayout: true }} />
        </div>
        <div className="panel-label inspection-header">Output Inspection</div>
        <div className="inspection-section">
          <Editor 
            theme="vs-dark" 
            language={ast.target === 'python' ? 'python' : 'html'} 
            value={inspectionCode} 
            options={{ 
              readOnly: true, 
              minimap: { enabled: false }, 
              fontSize: 12, 
              automaticLayout: true,
              wordWrap: "on",
              scrollBeyondLastLine: false
            }} 
          />
        </div>
      </div>
    </div>
  );
}

const modernThemeCSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=JetBrains+Mono&display=swap');
  
  :root { 
    --bg: #0d0f14; 
    --panel: #151820; 
    --accent: #6366f1; 
    --border: #222632; 
    --text: #94a3b8; 
    --text-bright: #ffffff;
  }

  body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: 'Inter', sans-serif; overflow: hidden; }
  .app-container { position: fixed; inset: 0; display: flex; padding-top: 32px; }

  .top-menu { 
    position: absolute; top: 0; left: 0; right: 0; height: 32px; background: #000; 
    display: flex; align-items: center; padding: 0 15px; border-bottom: 1px solid var(--border); 
    z-index: 100; white-space: nowrap; overflow: hidden;
  }
  .menu-brand { color: var(--accent); font-weight: 700; letter-spacing: 1px; font-size: 11px; flex-shrink: 0; margin-right: 25px; }
  .project-path-display { color: #475569; font-family: 'JetBrains Mono'; font-size: 10px; flex: 1; overflow: hidden; text-overflow: ellipsis; }

  .empty-state { flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; }
  .btn-main {
    background: var(--accent); color: white; border: none; padding: 10px 20px; border-radius: 4px;
    font-family: 'Inter', sans-serif; font-size: 12px; font-weight: 600; cursor: pointer;
    border: 1px solid rgba(255, 255, 255, 0.1); transition: background 0.2s;
  }
  .btn-main:hover { background: #4f46e5; }

  .side-panel { display: flex; flex-direction: column; background: var(--panel); height: 100%; }
  .panel-label { padding: 10px 14px; font-size: 10px; font-weight: 700; background: #0a0c12; color: #475569; text-transform: uppercase; border-bottom: 1px solid var(--border); }
  
  .file-tree { flex: 1; overflow-y: auto; padding: 10px 0; }
  .project-title { font-weight: 700; color: var(--text-bright); text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; }
  
  .file-item { 
    padding: 4px 12px; font-size: 13px; cursor: pointer; display: flex; gap: 8px; align-items: center; 
    color: var(--text); transition: 0.1s; border-left: 2px solid transparent; white-space: nowrap;
  }
  .file-item:hover { background: #1c212c; color: var(--text-bright); }
  .file-item.active { background: #1e2230; color: #fff; border-left-color: var(--accent); }
  .tree-children { margin-left: 18px; border-left: 1px solid #2a2f3e; }

  .file-icon { width: 16px; height: 16px; background-size: contain; background-repeat: no-repeat; background-position: center; flex-shrink: 0; }
  .folder-closed { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'%3E%3C/path%3E%3C/svg%3E"); }
  .folder-open { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%236366f1' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2'%3E%3C/path%3E%3C/svg%3E"); }
  .logo-html { background-image: url("https://cdn.jsdelivr.net/gh/devicons/devicon/icons/html5/html5-original.svg"); }
  .logo-css { background-image: url("https://cdn.jsdelivr.net/gh/devicons/devicon/icons/css3/css3-original.svg"); }
  .logo-js { background-image: url("https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg"); }
  .logo-py { background-image: url("https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg"); }
  .logo-vibe { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236366f1' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M13 2L3 14h9l-1 8 10-12h-9l1-8z'%3E%3C/path%3E%3C/svg%3E"); }
  .logo-file { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z'%3E%3C/path%3E%3Cpolyline points='14 2 14 8 20 8'%3E%3C/polyline%3E%3C/svg%3E"); }

  .main-panel { display: flex; flex-direction: column; height: 100%; background: #000; overflow: hidden; }
  .tab-header { display: flex; background: #0a0c12; height: 36px; border-bottom: 1px solid var(--border); justify-content: space-between; align-items: center; }
  .tabs-left { display: flex; height: 100%; }
  .tab { padding: 0 20px; display: flex; align-items: center; font-size: 11px; cursor: pointer; color: #4b5563; border-right: 1px solid var(--border); }
  .tab.active { background: var(--panel); color: var(--accent); font-weight: 600; border-top: 1px solid var(--accent); }
  
  .lang-selector-container { margin-right: 10px; position: relative; }
  .lang-btn { background: #1a1d26; color: var(--text); border: 1px solid var(--border); padding: 4px 10px; border-radius: 4px; font-size: 10px; cursor: pointer; }
  .lang-dropdown { position: absolute; top: 110%; right: 0; background: #1a1d26; border: 1px solid var(--border); z-index: 1000; width: 140px; box-shadow: 0 10px 20px rgba(0,0,0,0.5); }
  .lang-option { padding: 10px; font-size: 11px; color: var(--text); cursor: pointer; }
  .lang-option:hover { background: var(--accent); color: white; }

  .tab-content { flex: 1; position: relative; }
  .editor-container { position: absolute; inset: 0; }
  .preview-container { height: 100%; width: 100%; background: #fff; }
  .preview-frame { width: 100%; height: 100%; border: none; }
  .no-preview { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--bg); color: #475569; }

  .resizer { width: 2px; background: #1a1d26; cursor: col-resize; transition: 0.2s; }
  .resizer:hover { background: var(--accent); width: 4px; }

  .ast-section { height: 35%; border-bottom: 2px solid #000; }
  .inspection-section { height: 65%; }
/* Floating Read-Only Popup */
  .read-only-popup {
    position: absolute;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    pointer-events: none; /* Allows clicking through to the editor if needed */
  }

  .popup-content {
    background: rgba(30, 34, 48, 0.95);
    border: 1px solid var(--accent);
    color: var(--text-bright);
    padding: 8px 16px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    backdrop-filter: blur(4px);
    animation: fadeInDown 0.3s ease;
  }

  .popup-content strong {
    color: var(--accent);
    margin: 0 4px;
  }

  @keyframes fadeInDown {
    from { opacity: 0; transform: translateY(-10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-thumb { background: #2a2d38; border-radius: 10px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--accent); }
`;