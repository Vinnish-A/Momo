const { app, BrowserWindow, net, protocol, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([{scheme:'studio',privileges:{
  standard:true,secure:true,supportFetchAPI:true,stream:true
}}]);
app.setPath('userData',path.join(app.getPath('appData'),'MomoLivePrototype'));
app.whenReady().then(()=>{
  const root = path.join(__dirname,'public');
  protocol.handle('studio', req=>{
    const url = new URL(req.url);
    const file = path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if (url.host!=='live' || !file.startsWith(root+path.sep)) return new Response(null,{status:403});
    return net.fetch(pathToFileURL(file).href);
  });
  session.defaultSession.setPermissionRequestHandler((wc,permission,cb)=>cb(permission==='fullscreen' && wc.getURL().startsWith('studio://live/')));
  const win=new BrowserWindow({
    title:'歇会儿直播',width:1440,height:882,minWidth:1040,minHeight:640,
    backgroundColor:'#f7f8fa',autoHideMenuBar:true,icon:path.join(root,'avatar.png'),
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.loadURL('studio://live/platform/index.html');
});
app.on('window-all-closed',()=>app.quit());
