const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Project Management
  openProject: () => ipcRenderer.invoke('open-project'),
  initProject: (p) => ipcRenderer.invoke('init-project', p),
  
  // File System Access
  readFolder: (p) => ipcRenderer.invoke('read-folder', p),
  readFile: (p) => ipcRenderer.invoke('read-file', p),
  saveFile: (data) => ipcRenderer.invoke('save-file', data),
  deleteFile: (path) => ipcRenderer.invoke('delete-file', path)
});