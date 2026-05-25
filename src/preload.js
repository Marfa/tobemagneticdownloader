const { contextBridge, ipcRenderer } = require('electron');

try {
  contextBridge.exposeInMainWorld('tbmDownloader', {
    login: (payload) => ipcRenderer.invoke('auth:login', payload),
    logout: () => ipcRenderer.invoke('app:logout'),
    getSession: () => ipcRenderer.invoke('session:get'),
    setLesson: (rawInput) => ipcRenderer.invoke('session:setLesson', rawInput),
    getSettings: () => ipcRenderer.invoke('settings:get'),
    saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
    findAudio: () => ipcRenderer.invoke('audio:find'),
    downloadAudio: () => ipcRenderer.invoke('audio:download'),
    onDownloadProgress: (callback) => {
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on('audio:progress', handler);
      return () => ipcRenderer.removeListener('audio:progress', handler);
    },
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    checkForUpdate: () => ipcRenderer.invoke('app:checkForUpdate'),
    openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
  });
} catch (err) {
  console.error('[preload] failed to expose tbmDownloader:', err);
}
