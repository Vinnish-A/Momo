const {execFile} = require('node:child_process');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const appId = 'Nengmao.Live';
const tags = new Set(['momo', 'momo-21']);
const script = readFileSync(path.join(__dirname, 'schedule.ps1'), 'utf8');
const xmlText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function toast({title, body, tag, silent}, icon) {
  if (!tags.has(tag) || !body || !title) throw new Error('通知字段不完整');
  const avatar = xmlText(pathToFileURL(icon).href);
  return '<toast launch="type=click&amp;tag=' + tag + '"><visual><binding template="ToastGeneric">' +
    '<image placement="appLogoOverride" hint-crop="circle" src="' + avatar + '"/>' +
    '<text>' + xmlText(title) + '</text><text>' + xmlText(body) + '</text></binding></visual>' +
    (silent ? '<audio silent="true"/>' : '') + '</toast>';
}

function scheduled(job) {
  const ps = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((resolve, reject) => {
    const proc = execFile(ps, ['-NoProfile', '-NonInteractive', '-Command', script],
      {windowsHide: true, timeout: 5000}, err => err ? reject(err) : resolve(true));
    proc.stdin.on('error', reject);
    proc.stdin.end(JSON.stringify({...job, app: appId}));
  });
}

function notifications(Notification, icon, activate) {
  let recent = {time: 0};
  const items = new Map();
  const queues = new Map();
  const click = tag => {
    // Windows 同一次点击可同时触发进程内回调与 COM 激活。
    if (!tags.has(tag) || (tag === recent.tag && Date.now() - recent.time < 750)) return;
    recent = {tag, time: Date.now()};
    activate(tag);
  };
  Notification.handleActivation(details => click(new URLSearchParams(details.arguments).get('tag')));
  // Electron 45 初始化通知时注册当前用户的开始菜单快捷方式和 COM 点击回调。
  const supported = Notification.isSupported();
  function enqueue(tag, job) {
    if (!supported || !tags.has(tag)) return false;
    // 取消必须排在同一标签的预约之后，否则快速回房还会再响一次。
    const task = (queues.get(tag) || Promise.resolve()).then(() => scheduled({tag, ...job}))
      .catch(error => { console.error('能猫定时通知失败', error.code); return false; });
    queues.set(tag, task);
    return task;
  }
  return {
    notify(data) {
      if (!supported) return false;
      const {tag} = data;
      const note = new Notification({id: tag, toastXml: toast(data, icon)});
      items.set(tag, note);
      return new Promise(resolve => {
        note.once('show', () => resolve(true));
        note.once('failed', () => { console.error('能猫通知发送失败'); resolve(false); });
        note.once('click', () => click(tag));
        note.show();
      });
    },
    schedule(data) {
      if (!Number.isFinite(data.at) || data.at <= Date.now()) return false;
      return enqueue(data.tag, {at: Math.floor(data.at), xml: toast(data, icon)});
    },
    cancel(tag) {
      if (!supported || !tags.has(tag)) return false;
      items.get(tag)?.close();
      items.delete(tag);
      Notification.remove(tag);
      return enqueue(tag, {});
    },
  };
}

module.exports = {appId, notifications, toast};
