const {contextBridge, ipcRenderer} = require('electron');

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('nengmao', {
    platform: process.platform,
    notify: data => ipcRenderer.invoke('nm:notify', data),
    schedule: data => ipcRenderer.invoke('nm:schedule', data),
    cancel: tag => ipcRenderer.invoke('nm:cancel', tag),
    onActivate(callback) {
      ipcRenderer.on('nm:activate', (_, tag) => callback(tag));
      ipcRenderer.send('nm:ready');
    },
    onFocus(callback) {
      ipcRenderer.on('nm:focus', (_, active) => callback(active));
    },
    onClose(callback) {
      ipcRenderer.once('nm:close', async () => {
        try { await callback(); }
        finally { ipcRenderer.send('nm:closed'); }
      });
      ipcRenderer.send('nm:watch-close');
    },
  });
}
