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
    onClose(callback, confirm) {
      ipcRenderer.on('nm:confirm', () => confirm());
      ipcRenderer.on('nm:close', async () => {
        let exit = true;
        try {
          exit = (await callback(() => ipcRenderer.send('nm:asking'),
                                 () => ipcRenderer.send('nm:leaving'))) !== false;
        } finally { ipcRenderer.send(exit ? 'nm:closed' : 'nm:stay'); }
      });
      ipcRenderer.send('nm:watch-close');
    },
  });
}
