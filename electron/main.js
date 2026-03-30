const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs-extra');

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'logo.png');

  const win = new BrowserWindow({
    width: 1400, 
    height: 900,
    title: "VIBE IDE",
    icon: iconPath, // Constructor icon
    backgroundColor: '#0a0c12',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  // EXPLICIT ICON CALL (Fixes most Windows taskbar issues)
  win.setIcon(iconPath);

  Menu.setApplicationMenu(null);
  win.loadURL('http://localhost:5173');

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('page-title-updated', (e) => e.preventDefault());
}

// 1. Open Project Handler
ipcMain.handle('open-project', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({ 
    properties: ['openDirectory'] 
  });
  
  if (canceled) return null;
  
  const projectPath = filePaths[0];
  const vibeExists = await fs.pathExists(path.join(projectPath, 'VIBE', 'app.vibe'));
  
  return { projectPath, vibeExists };
});

// 2. Initialize Project Handler (VIBE Branding)
ipcMain.handle('init-project', async (e, p) => {
  try {
    const vibeDir = path.join(p, 'VIBE');
    const appDir = path.join(p, 'APP');
    const vibeFilePath = path.join(vibeDir, 'app.vibe');

    await fs.ensureDir(vibeDir);
    await fs.ensureDir(appDir);

    if (!(await fs.pathExists(vibeFilePath))) {
      const initialTemplate = `create title "Welcome to VIBE-IDE".\ncreate text "Start building with simple syntax".`;
      await fs.writeFile(vibeFilePath, initialTemplate);
    }
    return true;
  } catch (err) {
    console.error("Failed to init project:", err);
    return false;
  }
});

// 3. Recursive Folder Scanner
ipcMain.handle('read-folder', async (e, p) => {
  const scan = async (dir) => {
    const files = await fs.readdir(dir);
    return Promise.all(files.map(async f => {
      const fullPath = path.join(dir, f);
      const stat = await fs.stat(fullPath);
      return {
        name: f, 
        path: fullPath,
        isDirectory: stat.isDirectory(),
        children: stat.isDirectory() ? await scan(fullPath) : null
      };
    }));
  };
  return scan(p);
});

// 4. File Operations
ipcMain.handle('read-file', async (e, p) => fs.readFile(p, 'utf8'));

ipcMain.handle('save-file', async (e, { filePath, content }) => {
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content);
  return { success: true };
});

ipcMain.handle('delete-file', async (e, filePath) => {
  if (await fs.pathExists(filePath)) {
    await fs.remove(filePath);
    return { success: true };
  }
  return { success: false };
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});