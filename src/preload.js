const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadUrl: (url) => ipcRenderer.send('load-kick-url', url),
  onChatMessage: (callback) => ipcRenderer.on('new-chat-message', (event, data) => callback(data)),
  toggleMonitoring: (isMonitoring) => ipcRenderer.send('toggle-monitoring', isMonitoring),
  typeInChat: (text) => ipcRenderer.send('type-in-chat', text)
});
