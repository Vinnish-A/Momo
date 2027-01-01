const {app, BrowserWindow, dialog, ipcMain, Notification, protocol, session} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {origin, local, handler, backend} = require('./protocol.cjs');
const {appId, notifications} = require('./toast.cjs');

const root = path.join(__dirname, 'public');
const avatar = path.join(root, 'motions/assets/avatar/selfie.png');
const testing = app.commandLine.hasSwitch('test-server');
const server = backend(testing ? app.commandLine.getSwitchValue('test-server') : null);
if (testing && !app.commandLine.getSwitchValue('test-server')) throw new Error('测试服务地址不能为空');
const profile = testing ? app.commandLine.getSwitchValue('user-data-dir') ||
  fs.mkdtempSync(path.join(app.getPath('temp'), 'nengmao-test-')) : path.join(app.getPath('appData'), 'NengmaoLive');
app.setPath('userData', profile);
app.setName('能猫');
if (!testing && process.platform === 'win32') app.setAppUserModelId(appId);
protocol.registerSchemesAsPrivileged([{scheme: 'nengmao', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true,
}}]);

let win;
function front() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function connect() {
  const wc = win.webContents;
  const trusted = event => event.sender === wc && event.senderFrame === wc.mainFrame && local(wc.getURL());
  let listening = false, pending, watchClose = false, closing = false, deadline;
  function activate(tag) {
    front();
    if (listening) wc.send('nm:activate', tag);
    else pending = tag;
  }
  const service = !testing && process.platform === 'win32' ? notifications(Notification, avatar, activate) : null;
  for (const op of ['notify', 'schedule', 'cancel']) {
    ipcMain.handle('nm:' + op, (event, data) => trusted(event) && service ? service[op](data) : false);
  }
  ipcMain.on('nm:ready', event => {
    if (!trusted(event)) return;
    listening = true;
    if (pending) { activate(pending); pending = null; }
  });
  wc.on('did-navigate', () => { listening = false; watchClose = false; });
  win.on('focus', () => wc.send('nm:focus', true));
  win.on('blur', () => wc.send('nm:focus', false));

  function finish() {
    clearTimeout(deadline);
    watchClose = false;
    win.close();
  }
  ipcMain.on('nm:watch-close', event => { if (trusted(event)) watchClose = true; });
  ipcMain.on('nm:closed', event => { if (closing && trusted(event)) finish(); });
  win.on('close', event => {
    if (!watchClose || wc.isCrashed()) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    // 只等真实离场回执，不让网络故障阻止退出。
    deadline = setTimeout(finish, 1500);
    wc.send('nm:close');
  });
  win.on('closed', () => app.quit());
}

function permissions() {
  const allowed = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write']);
  session.defaultSession.setPermissionCheckHandler((wc, permission) =>
    wc === win.webContents && local(wc.getURL()) && allowed.has(permission));
  session.defaultSession.setPermissionRequestHandler((wc, permission, decide, details) => {
    if (wc !== win.webContents || !local(wc.getURL())) return decide(false);
    if (permission !== 'media') return decide(allowed.has(permission));
    // 同桌只在主页面请求一次视频，允许后由 climax.js 立即停止轨道。
    if (testing || !details.isMainFrame || details.mediaTypes?.join() !== 'video') return decide(false);
    dialog.showMessageBox(win, {
      type: 'question', title: '能猫', message: '允许能猫使用摄像头吗？',
      buttons: ['允许', '拒绝'], defaultId: 1, cancelId: 1,
    }).then(({response}) => decide(response === 0));
  });
}

async function start() {
  protocol.handle('nengmao', handler(root, server));
  win = new BrowserWindow({
    width: 1440, height: 882, minWidth: 1040, minHeight: 640,
    backgroundColor: '#f7f8fa', icon: avatar, title: '能猫', autoHideMenuBar: true,
    webPreferences: {sandbox: true, contextIsolation: true, nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs')},
  });
  win.removeMenu();
  const wc = win.webContents;
  wc.on('will-frame-navigate', event => {
    if (!local(event.url)) event.preventDefault();
  });
  wc.setWindowOpenHandler(({url, frameName}) => {
    // 「在吗」的相册从会员卡独立打开，和首页共用图鉴。
    if (url === origin + 'homepage/' && local(wc.getURL())) return {action: 'allow',
      overrideBrowserWindowOptions: {width: 1120, height: 750, autoHideMenuBar: true}};
    // Chromium 的文档小窗从 about:blank 创建，内容由 pip.js 从本局搬入。
    if (url !== 'about:blank' || frameName !== 'nengmao-pip' || !local(wc.getURL())) return {action: 'deny'};
    return {action: 'allow', overrideBrowserWindowOptions: {
      autoHideMenuBar: true, alwaysOnTop: true, webPreferences: {sandbox: true, contextIsolation: true, nodeIntegration: false},
    }};
  });
  wc.on('did-create-window', child => {
    child.removeMenu();
    child.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
    child.webContents.on('will-navigate', event => { if (event.url !== origin + 'homepage/') event.preventDefault(); });
  });
  permissions();
  connect();
  await win.loadURL(origin);
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', front);
  app.whenReady().then(start).catch(error => { console.error(error); app.exit(1); });
} else app.quit();
