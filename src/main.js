const { app, BrowserWindow, WebContentsView, ipcMain } = require('electron');
const path = require('path');

let mainWindow;
let kickView;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  kickView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'kick-preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.contentView.addChildView(kickView);

  const resizeViews = () => {
    const bounds = mainWindow.getContentBounds();
    // Left side: 65% width, Right side (UI): 35% width
    const leftWidth = Math.floor(bounds.width * 0.65);
    kickView.setBounds({ x: 0, y: 0, width: leftWidth, height: bounds.height });
  };

  mainWindow.on('resize', resizeViews);
  mainWindow.on('ready-to-show', resizeViews); // Initial size

  mainWindow.loadFile(path.join(__dirname, 'index.html')).then(() => {
    resizeViews();
    // Default load kick.com
    kickView.webContents.loadURL('https://kick.com');
  });

  // Handle IPC from UI to Kick
  ipcMain.on('load-kick-url', (event, url) => {
    if (url && url.startsWith('http')) {
      kickView.webContents.loadURL(url);
    }
  });

  ipcMain.on('toggle-monitoring', (event, isMonitoring) => {
    kickView.webContents.send('set-monitoring', isMonitoring);
  });

  ipcMain.on('type-in-chat', (event, text) => {
    if (kickView) {
      kickView.webContents.send('type-in-chat', text);
    }
  });

  // Handle IPC from Kick to UI
  ipcMain.on('kick-chat-message', (event, data) => {
    mainWindow.webContents.send('new-chat-message', data);
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
