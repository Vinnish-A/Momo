// node --test tools/desktop/test/host.js，使用合成页面和模拟通知，不发送系统消息。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {origin, handler, backend} = require('../protocol.cjs');
const {toast, notifications} = require('../toast.cjs');

test('同一应用源加载目录、模块、流媒体', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nm-host-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  fs.mkdirSync(path.join(root, 'homepage'));
  fs.writeFileSync(path.join(root, 'homepage/index.html'), 'profile');
  fs.writeFileSync(path.join(root, 'scene.js'), 'export default 42');
  fs.writeFileSync(path.join(root, 'clip.mp4'), '0123456789');
  const host = handler(root);
  const load = (name, opts) => host(new Request(origin + name, opts));
  assert.equal(await (await load('homepage/')).text(), 'profile');
  const js = await load('scene.js?v=1');
  assert.equal(js.headers.get('content-type'), 'text/javascript');
  assert.equal(await js.text(), 'export default 42');
  for (const [range, expected] of [['bytes=1-3', '123'], ['bytes=8-', '89'], ['bytes=-4', '6789']]) {
    const r = await load('clip.mp4', {headers: {range}});
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('Content-Length'), String(expected.length));
    assert.equal(await r.text(), expected);
  }
  assert.equal((await load('clip.mp4', {headers: {range: 'bytes=11-'}})).status, 416);
  assert.equal((await load('clip.mp4', {method: 'HEAD'})).body, null);
  assert.equal((await load('missing')).status, 404);
  assert.equal((await load('..%2Fpackage.json')).status, 403);
  assert.equal((await host(new Request('nengmao://other/'))).status, 403);
});

test('仅透传实机 API，上传正文、查询、取消信号与响应状态不变', async t => {
  assert.equal(backend(), 'https://momo.3q.hair');
  assert.throws(() => backend('http://example.org:1234'));
  const server = backend('http://127.0.0.1:9876/');
  const host = handler('/tmp', server);
  const requested = [];
  t.mock.method(global, 'fetch', async (url, init) => {
    requested.push({url, ...init});
    return new Response('no', {status:409});
  });
  const url = origin + 'api/';
  const path = 'mogents/story/testslot/';
  const ctrl = new AbortController();
  const post = suffix => host(new Request(url + suffix, {method:'POST', body:'{}', signal:ctrl.signal}));
  for (const item of ['session', 'name', 'log', 'tts', 'board/progress', 'regs/tick', 'mogents/turn',
    'mogents/v6-step', path + 'leave', path + 'return', path + 'pause', path + 'resume',
    path + 'minimize', path + 'restore',
    path + 'choose/zaima', path + 'save/6', path + 'restore/1']) {
    assert.equal((await post(item)).status, 409);
    assert.equal(requested.at(-1).url, server + '/api/' + item);
    assert.equal(Buffer.from(requested.at(-1).body).toString(), '{}');
  }
  assert.equal((await host(new Request(url + 'mogents/ledger?sid=testslot'))).status, 409);
  assert.equal(requested.at(-1).url, server + '/api/mogents/ledger?sid=testslot');
  const count = requested.length;
  for (const item of ['admin', path + 'jump', path + 'save/7', path + 'restore/7', path + 'minimize/1', 'other']) assert.equal((await post(item)).status, 403);
  assert.equal(requested.length, count);
  ctrl.abort();
  assert.equal(requested[0].signal.aborted, true);
});

test('同一通知的进程内点击与系统激活只恢复一次，冷启动可辨别晚九点通知', async () => {
  const seen = [];
  let current;
  class Fake extends EventEmitter {
    static isSupported() { return true; }
    static handleActivation(callback) { this.activate = callback; }
    constructor(opts) { super(); this.opts = opts; current = this; }
    show() { this.emit('show'); }
  }
  const service = notifications(Fake, '/tmp/avatar.png', tag => seen.push(tag));
  assert.equal(await service.notify({tag:'momo', title:'寞寞', body:'<青枣>&', silent:true}), true);
  assert.match(current.opts.toastXml, /&lt;青枣&gt;&amp;/);
  assert.match(current.opts.toastXml, /silent="true"/);
  current.emit('click');
  Fake.activate({arguments:'type=click&tag=momo'});
  Fake.activate({arguments:'type=click&tag=momo-21'});
  assert.deepEqual(seen, ['momo', 'momo-21']);
  assert.throws(() => toast({tag:'x', title:'寞寞', body:'测试'}, '/tmp/avatar.png'));
  assert.equal(service.schedule({at: Date.now() - 100}), false);
});

// 真实的主进程入口和 preload 在两个作用域执行，只有系统窗口、托盘和 IPC 由测试替代。
const testRoot = fs.mkdtempSync(path.join(os.tmpdir(),'momo-host-'));
test.after(()=>fs.rmSync(testRoot,{recursive:true,force:true}));
async function shell({noTray=false}={}) {
  const profile=fs.mkdtempSync(path.join(testRoot,'profile-'));
  const writes=[];
  let shortcut;
  const shortcuts={
    writeShortcutLink(file,op,options){
      assert.equal(file,path.join(profile,'test-desktop','寞寞.lnk'));
      if (op==='create') fs.writeFileSync(file,'',{flag:'wx'});
      shortcut={...shortcut,...options};
      writes.push([op,path.basename(options.icon)]);
      return true;
    },
    readShortcutLink(){return shortcut;},
  };
  const vm = require('node:vm');
  const app = Object.assign(new EventEmitter(), {
    commandLine: {
      hasSwitch: key => key==='test-server',
      getSwitchValue: key => key==='test-server' ? 'http://127.0.0.1:9333' : profile,
    },
    setName(name){this.name=name;}, setPath(){}, requestSingleInstanceLock:()=>true,
    whenReady:()=>Promise.resolve(), quit(){this.quits++;}, quits:0,
  });
  const ipcMain = Object.assign(new EventEmitter(), {handle(){}});
  const ipcRenderer = new EventEmitter();
  const wc = Object.assign(new EventEmitter(), {
    mainFrame:{}, isCrashed:()=>false, getURL:()=>origin,
    send:(channel,...args)=>ipcRenderer.emit(channel,{},...args),
    setWindowOpenHandler(){},
  });
  ipcRenderer.send=(channel,...args)=>ipcMain.emit(channel,{sender:wc,senderFrame:wc.mainFrame},...args);
  const icons=[],warnings=[];
  let win,host;
  class Window extends EventEmitter {
    webContents=wc;
    minimized=false;
    visible=true;
    focuses=0;
    destroyed=false;
    constructor({title,icon}){super();win=this;this.title=title;this.marks=[icon.key];}
    setIcon(image){this.marks.push(image.key);}
    hookWindowMessage(id,callback){this.on('wm'+id,callback);}
    getBounds(){return {x:40,y:20,width:1440,height:882};}
    removeMenu(){}
    async loadURL(){}
    minimize(){this.minimized=true;this.emit('blur');this.emit('minimize');}
    hide(){this.visible=false;}
    show(){this.visible=true;this.emit('show');}
    restore(){this.minimized=false;this.emit('restore');}
    focus(){this.focuses++;this.emit('focus');}
    isMinimized(){return this.minimized;}
    isVisible(){return this.visible&&!this.minimized;}
    isDestroyed(){return this.destroyed;}
    close(){
      let cancel=false;
      this.emit('close',{preventDefault(){cancel=true;}});
      if(!cancel){this.destroyed=true;this.emit('closed');}
    }
  }
  class Icon extends EventEmitter {
    constructor(image){super();icons.push(this);this.marks=[image.key];}
    setImage(image){this.marks.push(image.key);}
    setToolTip(text){this.tip=text;}
    setContextMenu(menu){if(noTray)throw Error('托盘不可用');this.menu=menu;}
    destroy(){this.removed=true;}
  }
  const electron={
    app, shell:shortcuts, ipcMain, ipcRenderer, Tray:Icon, BrowserWindow:Window, Menu:{buildFromTemplate:items=>items},
    nativeImage:{
      createFromPath:file=>({
        key:path.basename(file,'.png'),isEmpty:()=>false,
        resize(){return {key:this.key,toBitmap:()=>Buffer.alloc(4096)};}
      }),
      createFromBitmap(pixels){
        assert.equal(pixels.readUInt32LE((6*32+25)*4),0xffee3148);
        assert.equal(pixels.readUInt32LE(0),0);
        return {key:'unread'};
      },
    },
    contextBridge:{exposeInMainWorld(name,value){host=value;}},
    protocol:{registerSchemesAsPrivileged(){},handle(){}},
    session:{defaultSession:{setPermissionCheckHandler(){},setPermissionRequestHandler(){}}},
  };
  const timers=new Set();
  function run(file){
    const dir=path.join(__dirname,'..');
    vm.runInNewContext(fs.readFileSync(path.join(dir,file),'utf8'),{
      __dirname:dir,require:name=>name==='electron'?electron:require(name.startsWith('.')?'../'+name:name),
      process:{isMainFrame:true,platform:'win32',execPath:path.join(profile,'Momo.exe')},console:{warn:message=>warnings.push(message)},
      setTimeout:(fn,ms)=>{timers.add(ms);return ms;},clearTimeout:id=>timers.delete(id),
    },{filename:file});
  }
  run('main.cjs');
  await new Promise(setImmediate);
  run('preload.cjs');
  return {host,win,icons,app,ipcMain,warnings,timers,profile,writes,shortcuts};
}

test('标题栏与关闭弹窗的最小化都挂入同一托盘，单击、双击、菜单和二次启动可还原',async()=>{
  const {host,win,icons,ipcMain,app}=await shell();
  const states=[];
  host.onTray(on=>states.push(on));
  ipcMain.emit('nm:minimize',{sender:win.webContents,senderFrame:{}});
  assert.equal(icons.length,0);
  let closed=0;
  host.onClose(asking=>{closed++;asking();host.minimize();return false;});
  for(const restore of [i=>i.emit('click'),i=>i.emit('double-click'),i=>i.menu[0].click(),()=>app.emit('second-instance')]){
    const focus=win.focuses;
    if(!closed)win.close();else win.minimize();
    await new Promise(setImmediate);
    assert.equal(win.visible,false);
    assert.equal(win.focuses,focus);
    assert.equal(win.destroyed,false);
    assert.equal(icons.length,focus+1);
    const icon=icons.at(-1);
    assert.equal(icon.tip,'寞寞');
    assert.equal(icon.menu[0].label,'打开寞寞');
    assert.equal(icon.menu[2].label,'退出寞寞');
    restore(icon);
    assert.ok(win.isVisible());
    assert.ok(icon.removed);
    assert.equal(win.focuses,focus+1);
  }
  assert.deepEqual(states,[true,false,true,false,true,false,true,false]);
  assert.equal(closed,1);
});

test('寞寞主窗口只接受主文档的六种图标，重复状态不重绘，换档重置',async()=>{
  const {host,win,app,ipcMain}=await shell();
  assert.equal(app.name,'寞寞');
  assert.equal(win.title,'寞寞');
  const wc=win.webContents;
  ipcMain.emit('nm:mark',{sender:wc,senderFrame:{}},'left');
  ipcMain.emit('nm:mark',{sender:{},senderFrame:wc.mainFrame},'right');
  wc.getURL=()=>'about:blank';
  host.setMark('blink');
  wc.getURL=()=>origin;
  for(const key of ['normal','../left','toString',null,'left','left','right','blink','iris','closed'])host.setMark(key);
  wc.emit('did-navigate');
  assert.deepEqual(win.marks,['normal','left','right','blink','iris','closed','normal']);
});

test('托盘悬停合眼，切幕和移开跟随当前主窗口，重建后不残留悬停',async()=>{
  const {host,win,icons}=await shell();
  host.setMark('left');
  host.minimize();
  const icon=icons[0];
  icon.emit('mouse-enter');
  icon.emit('mouse-enter');
  host.setMark('right');
  icon.emit('mouse-leave');
  host.setMark('iris');
  icon.emit('mouse-enter');
  icon.emit('mouse-leave');
  icon.emit('mouse-enter');
  assert.deepEqual(icon.marks,['left','blink','right','iris','closed','iris','closed']);
  assert.deepEqual(win.marks,['normal','left','right','iris']);
  icon.emit('click');
  host.minimize();
  host.setMark('normal');
  assert.deepEqual(icons[1].marks,['iris','normal']);
});

test('只送主窗口原生关闭按钮和第三幕手动拖窗事件，最小化、重载和退出后停送',async()=>{
  const {host,win}=await shell();
  const events=[];
  host.onWindowEffect((...args)=>events.push(args));
  const hit=type=>win.emit('wm160',Buffer.from([type,0,0,0,0,0,0,0]));
  const leave=()=>win.emit('wm674');
  const drag=()=>win.emit('will-move',{}, {x:80,y:10});
  host.setAct('I');
  hit(20);leave();drag();
  host.setAct('II');
  hit(2);hit(20);hit(20);leave();drag();
  assert.deepEqual(events,[['close']]);
  host.setAct('III');
  drag();hit(20);leave();
  assert.deepEqual(events,[['close'],['move',40,-10],['close']]);
  host.minimize();
  hit(20);leave();drag();
  win.restore();win.show();
  win.webContents.emit('did-navigate');
  hit(20);leave();drag();
  host.setAct('IV');
  host.onClose(asking=>{asking();return new Promise(()=>{});});
  win.close();
  hit(20);
  assert.equal(events.length,3);
  assert.equal(win.focuses,0);
});

test('未读红点只随本次托盘，悬停和换幕保留，恢复清掉，子页不能伪造',async()=>{
  const {host,win,icons,ipcMain}=await shell();
  host.setUnread(true);
  host.minimize();
  const icon=icons[0];
  ipcMain.emit('nm:unread',{sender:win.webContents,senderFrame:{}},true);
  host.setUnread('1');
  assert.equal(icon.tip,'寞寞');
  host.setUnread(true);
  host.setUnread(true);
  assert.equal(icon.tip,'寞寞 · 1 条未读私信');
  assert.deepEqual(icon.marks,['normal','unread']);
  icon.emit('mouse-enter');
  host.setMark('iris');
  assert.equal(icon.marks.at(-1),'unread');
  assert.deepEqual(win.marks,['normal','iris']);
  host.setUnread(false);
  assert.equal(icon.marks.at(-1),'closed');
  assert.equal(icon.tip,'寞寞');
  host.setUnread(true);
  icon.emit('click');
  host.minimize();
  assert.deepEqual(icons[1].marks,['iris']);
  assert.equal(icons[1].tip,'寞寞');
});

test('托盘初始化异常时仍能从任务栏还原，启动中提前最小化也收到后台状态',async()=>{
  const {host,win,icons,warnings}=await shell({noTray:true});
  const states=[];
  win.minimize();
  host.onTray(on=>states.push(on));
  assert.equal(warnings.length,1);
  assert.ok(icons[0].removed);
  assert.ok(win.minimized && win.visible);
  win.restore();
  assert.deepEqual(states,[true,false]);
});

test('托盘退出跳过挽留，后台等待离场回执，完成才清理图标',async()=>{
  const {host,win,icons,app,timers}=await shell();
  let done,force;
  host.onClose((asking,leaving,forceExit)=>{
    force=forceExit;
    leaving();
    return new Promise(resolve=>{done=resolve;});
  });
  host.minimize();
  const icon=icons[0];
  icon.menu[2].click();
  assert.equal(force,true);
  assert.equal(win.destroyed,false);
  assert.deepEqual([...timers],[1500]);
  done();
  await new Promise(setImmediate);
  assert.equal(app.quits,1);
  assert.equal(win.focuses,0);
  assert.ok(win.destroyed && icon.removed);
  assert.equal(timers.size,0);
});

test('挽留弹窗期间再按一次关闭，仍然确认原请求且只退出一次',async()=>{
  const {host,win,app,timers}=await shell();
  let confirm,asks=0;
  host.onClose(async(asking,leaving,forceExit)=>{
    assert.equal(forceExit,false);
    asks++;
    asking();
    await new Promise(resolve=>{confirm=resolve;});
    leaving();
  },()=>confirm());
  win.close();
  assert.equal(timers.size,0);
  assert.equal(win.destroyed,false);
  win.close();
  await new Promise(setImmediate);
  assert.equal(asks,1);
  assert.equal(app.quits,1);
});

test('托盘收起小窗后原样恢复，不关闭小窗或抢焦点',async()=>{
  const {host,win,icons}=await shell();
  const states=[];
  const child=Object.assign(new EventEmitter(),{
    removeMenu(){},setIcon(){},isFocused:()=>false,
    webContents:Object.assign(new EventEmitter(),{setWindowOpenHandler(){}}),
    hide:()=>states.push('hide'),showInactive:()=>states.push('restore'),
  });
  win.webContents.emit('did-create-window',child,{frameName:'nengmao-pip'});
  host.minimize();
  icons.at(-1).emit('click');
  child.emit('closed');
  host.minimize();
  icons.at(-1).emit('click');
  assert.deepEqual(states,['hide','restore']);
});

test('确认框打开时重载，下一份文档首次关窗仍询问',async()=>{
  const {host,win,timers,ipcMain}=await shell();
  let asks=0,confirms=0;
  host.onClose(asking=>{
    asks++;
    asking();
    return new Promise(()=>{});
  },()=>{confirms++;});
  win.close();
  win.webContents.emit('did-navigate');
  // 新页面的 preload 会重新注册关窗监听。
  ipcMain.emit('nm:watch-close',{sender:win.webContents,senderFrame:win.webContents.mainFrame});
  win.close();
  assert.equal(asks,2);
  assert.equal(confirms,0);
  assert.equal(timers.size,0);
});

test('桌面快捷方式只在主文档切幕时换图，眨眼、悬停和重载不落盘',async()=>{
  const {host,win,ipcMain,writes,warnings,shortcuts}=await shell();
  const wc=win.webContents;
  ipcMain.emit('nm:act',{sender:wc,senderFrame:{}},'IV');
  for(const key of ['bad','../iris','constructor',1,null])host.setAct(key);
  assert.equal(writes.length,0);
  host.setAct('I');
  host.setAct('II');
  host.setMark('right');
  host.setMark('blink');
  host.setMark('normal');
  wc.emit('did-navigate');
  host.setAct('II');
  host.setAct('III');
  host.setAct('IV');
  host.setAct('V');
  host.setAct('I');
  assert.deepEqual(writes,[
    ['create','normal.ico'],['update','right.ico'],['update','left.ico'],
    ['update','iris.ico'],['update','near.ico'],['update','normal.ico'],
  ]);
  assert.equal(shortcuts.readShortcutLink().appUserModelId,'Nengmao.Live');
  assert.equal(warnings.length,0);
});

test('尊重删除、改图标和同名的其他程序，桌面不可写时仍能玩',async t=>{
  const {host,profile,writes,shortcuts,warnings}=await shell();
  host.setAct('I');
  const link=path.join(profile,'test-desktop','寞寞.lnk');
  const entry=shortcuts.readShortcutLink();
  entry.icon='custom.ico';
  host.setAct('II');
  entry.icon='';
  entry.target='another.exe';
  host.setAct('III');
  fs.unlinkSync(link);
  host.setAct('IV');
  assert.equal(writes.length,1);
  assert.equal(fs.existsSync(link),false);
  assert.equal(warnings.length,0);
  const other=await shell();
  const warn=t.mock.method(console,'warn',()=>{});
  other.shortcuts.writeShortcutLink=()=>false;
  other.host.setAct('IV');
  assert.equal(warn.mock.callCount(),1);
  other.host.setMark('iris');
  assert.equal(other.win.marks.at(-1),'iris');
});
