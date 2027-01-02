const {contextBridge, ipcRenderer} = require('electron');

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('nengmao', {
    platform: process.platform,
    setAct(act) { ipcRenderer.send('nm:act', act); },
    setUnread(on) { ipcRenderer.send('nm:unread', on); },
    onWindowEffect(callback) {
      ipcRenderer.on('nm:window-effect', (_, ...args) => callback(...args));
    },
    setMark(key) {
      ipcRenderer.send('nm:mark', key);
    },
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
    minimize() {
      ipcRenderer.send('nm:minimize');
    },
    onTray(callback) {
      ipcRenderer.on('nm:tray', (_, background) => callback(background));
      ipcRenderer.send('nm:watch-tray');
    },
    onClose(callback, confirm) {
      ipcRenderer.on('nm:confirm', () => confirm());
      ipcRenderer.on('nm:close', async (_, forceExit) => {
        let exit = true;
        try {
          exit = (await callback(() => ipcRenderer.send('nm:asking'),
                                 () => ipcRenderer.send('nm:leaving'), forceExit)) !== false;
        } finally { ipcRenderer.send(exit ? 'nm:closed' : 'nm:stay'); }
      });
      ipcRenderer.send('nm:watch-close');
    },
  });
}
