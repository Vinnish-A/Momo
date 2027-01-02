const {app, shell, BrowserWindow, dialog, ipcMain, Menu, nativeImage, Notification, protocol, session, Tray} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {origin, local, handler, backend} = require('./protocol.cjs');
const {desktopShortcut} = require('./shortcut.cjs');
const {appId, notifications} = require('./toast.cjs');

const root = path.join(__dirname, 'public');
const avatar = path.join(root, 'motions/assets/avatar/selfie.png');
const marks = new Map();
let mark = 'normal';
function loadMarks() {
  for (const key of ['normal','left','right','blink','iris','closed']) {
    const image = nativeImage.createFromPath(path.join(root, 'platform/mark', key + '.png'));
    if (image.isEmpty()) throw new Error('寞寞图标加载失败 ' + key);
    marks.set(key, {image, small:image.resize({width:32, height:32})});
  }
}
// 在 32px 托盘副本上画红点。Windows 位图按 BGRA 排列，不改任务栏或快捷方式。
function trayImage(key,unread) {
  const entry=marks.get(key);
  if (!unread) return entry.small;
  if (!entry.unread) {
    const pixels=entry.small.toBitmap();
    for(let y=0;y<=12;y++)for(let x=19;x<32;x++){
      const radius=(x-25)**2+(y-6)**2;
      if(radius<=36)pixels.writeUInt32LE(radius<=21 ? 0xffee3148 : 0xffffffff,4*(y*32+x));
    }
    entry.unread=nativeImage.createFromBitmap(pixels,{width:32,height:32});
  }
  return entry.unread;
}
const testing = app.commandLine.hasSwitch('test-server');
const server = backend(testing ? app.commandLine.getSwitchValue('test-server') : null);
if (testing && !app.commandLine.getSwitchValue('test-server')) throw new Error('测试服务地址不能为空');
const profile = testing ? app.commandLine.getSwitchValue('user-data-dir') ||
  fs.mkdtempSync(path.join(app.getPath('temp'), 'nengmao-test-')) : path.join(app.getPath('appData'), 'NengmaoLive');
app.setPath('userData', profile);
app.setName('寞寞');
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
  let listening = false, pending, watchClose = false, closing = false, asking = false, deadline;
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
  // 标题栏和关闭弹窗都先走原生最小化。托盘图标和菜单就绪后再隐藏任务栏入口。
  // 小窗随主窗口收起，保留播放器和当前房间。关闭小窗会触发离场。
  let pip;
  wc.on('did-create-window',(child,details)=>{
    if(details.frameName!=='nengmao-pip')return;
    pip=child;
    child.once('closed',()=>{if(pip===child)pip=null;});
  });
  let tray, background = false, watchTray = false;
  let hovering = false, trayMark, unread = false;
  // 悬停只改变托盘，移开后恢复当前剧情的图标。主进程只接受已装入的六种状态。
  function paintTray() {
    if (!tray) return;
    const key = hovering ? (mark==='iris' || mark==='closed' ? 'closed' : 'blink') : mark;
    const image=trayImage(key,unread);
    if (image===trayMark) return;
    tray.setImage(image);
    trayMark=image;
  }
  function setMark(key) {
    if (key===mark || !marks.has(key)) return;
    mark=key;
    win.setIcon(marks.get(mark).image);
    paintTray();
  }
  if (process.platform==='win32') {
    const desktop=testing ? path.join(profile,'test-desktop') : app.getPath('desktop');
    if (testing) fs.mkdirSync(desktop,{recursive:true});
    const setAct=desktopShortcut({shell,desktop,profile,appId,exe:process.execPath,marks:path.join(root,'platform/mark')});
    let act, near=false, lastMove=0;
    ipcMain.on('nm:act',(event,next)=>{
      if (!trusted(event) || !['I','II','III','IV','V'].includes(next)) return;
      act=next;
      setAct(act);
    });
    wc.on('did-navigate',()=>{act=null;near=false;});
    // 只取主窗口非客户区的命中类型，不读系统光标位置，也不阻止原生点击。
    const WM_NCMOUSEMOVE=0xa0, WM_NCMOUSELEAVE=0x2a2, HTCLOSE=20;
    win.hookWindowMessage(WM_NCMOUSEMOVE,w=>{
      const over=w.readUInt32LE(0)===HTCLOSE;
      if(over && !near && act && act!=='I' && !background && !closing)wc.send('nm:window-effect','close');
      near=over;
    });
    win.hookWindowMessage(WM_NCMOUSELEAVE,()=>{near=false;});
    // will-move 只响应用户拖窗，交给页面的只有本次位移。
    win.on('will-move',(_,next)=>{
      if(act!=='III' || background || closing || Date.now()-lastMove<40)return;
      const prev=win.getBounds();
      const dx=next.x-prev.x, dy=next.y-prev.y;
      if(!dx && !dy)return;
      lastMove=Date.now();
      wc.send('nm:window-effect','move',dx,dy);
    });
  }
  ipcMain.on('nm:mark', (event,key)=>{if (trusted(event)) setMark(key);});
  function setUnread(on) {
    if(!tray || on===unread)return;
    unread=on;
    tray.setToolTip(on?'寞寞 · 1 条未读私信':'寞寞');
    paintTray();
  }
  ipcMain.on('nm:unread',(event,on)=>{
    if (trusted(event) && background && !closing && typeof on==='boolean') setUnread(on);
  });
  function removeTray() {
    tray?.destroy();
    tray = null;
    hovering = unread = false;
  }
  function restored() {
    if (!background || !win.isVisible() || win.isMinimized()) return;
    background = false;
    pip?.showInactive();
    removeTray();
    if (watchTray) wc.send('nm:tray', false);
  }
  function exitTray() {
    if (!watchClose || wc.isCrashed()) return finish();
    requestClose(true);
  }
  ipcMain.on('nm:watch-tray', event => {
    if (!trusted(event)) return;
    watchTray = true;
    if (background) wc.send('nm:tray', true);
  });
  ipcMain.on('nm:minimize', event => {
    if (trusted(event) && !background) win.minimize();
  });
  win.on('minimize', () => {
    if (background) return;
    background = true;
    pip?.hide();
    if (watchTray) wc.send('nm:tray', true);
    try {
      trayMark = trayImage(mark,false);
      tray = new Tray(trayMark);
      tray.setToolTip('寞寞');
      tray.on('mouse-enter', ()=>{hovering=true;paintTray();});
      tray.on('mouse-leave', ()=>{hovering=false;paintTray();});
      tray.on('click', front);
      tray.on('double-click', front);
      tray.setContextMenu(Menu.buildFromTemplate([
        {label:'打开寞寞', click:front},
        {type:'separator'},
        {label:'退出寞寞', click:exitTray},
      ]));
    } catch (error) {
      removeTray();
      console.warn('无法创建寞寞托盘，窗口保留在任务栏', error.message);
      return;
    }
    win.hide();
  });
  win.on('show', restored);
  win.on('restore', restored);
  wc.on('did-navigate', () => {
    // 确认框和它的回调属于上一份文档。换档或重载不能把下一次关窗当作二次确认。
    clearTimeout(deadline);
    listening = watchClose = watchTray = asking = closing = false;
    setUnread(false);
    setMark('normal');
  });
  win.on('focus', () => {
    wc.send('nm:focus', true);
    restored();
  });
  win.on('blur', () => wc.send('nm:focus', false));

  ipcMain.on('nm:watch-close', event => { if (trusted(event)) watchClose = true; });
  function finish() {
    clearTimeout(deadline);
    watchClose = false;
    win.close();
  }
  function armClose(ms=1500) {
    clearTimeout(deadline);
    deadline = setTimeout(finish, ms);
  }
  ipcMain.on('nm:asking', event => {
    if (!closing || !trusted(event)) return;
    asking = true;
    clearTimeout(deadline);
  });
  ipcMain.on('nm:stay', event => {
    if (!closing || !trusted(event)) return;
    clearTimeout(deadline);
    asking = closing = false;
  });
  ipcMain.on('nm:leaving', event => {
    if (!closing || !trusted(event)) return;
    asking = false;
    armClose();
  });
  ipcMain.on('nm:closed', event => { if (closing && trusted(event)) finish(); });
  function requestClose(forceExit) {
    if (asking) {
      // 再关一次主窗口和明确点击退出走相同的离场回执。
      asking = false;
      armClose();
      wc.send('nm:confirm');
    } else if (!closing) {
      closing = true;
      // 普通房刚切换时会同步编译着色器。确认框打开以后不设时限。
      armClose(8000);
      wc.send('nm:close', forceExit);
    }
  }
  win.on('close', event => {
    if (!watchClose || wc.isCrashed()) return;
    event.preventDefault();
    requestClose(background);
  });
  win.on('closed', () => {
    clearTimeout(deadline);
    removeTray();
    app.quit();
  });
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
      type: 'question', title: '寞寞', message: '允许寞寞使用摄像头吗？',
      buttons: ['允许', '拒绝'], defaultId: 1, cancelId: 1,
    }).then(({response}) => decide(response === 0));
  });
}

async function start() {
  protocol.handle('nengmao', handler(root, server));
  loadMarks();
  win = new BrowserWindow({
    width: 1440, height: 882, minWidth: 1040, minHeight: 640,
    backgroundColor: '#f7f8fa', icon: marks.get(mark).image, title: '寞寞', autoHideMenuBar: true,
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
  wc.on('did-create-window', (child, details) => {
    if(details.frameName==='nengmao-pip'){
      // 小窗持有焦点时由剧情收回，把焦点交还原房。玩家切到其他程序则保持暂停。
      // 渲染器里的 window.close() 直接触发 closed，那时已经不能查询子窗口。
      let focused=child.isFocused();
      child.on('focus',()=>{focused=true;});
      child.on('blur',()=>{focused=false;});
      child.once('closed',()=>{
        if(focused && !win.isDestroyed() && win.isVisible() && !win.isMinimized())win.focus();
      });
    }
    child.removeMenu();
    child.setIcon(marks.get(mark).image);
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
