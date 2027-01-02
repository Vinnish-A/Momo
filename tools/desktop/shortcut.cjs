// Windows 资源管理器按图标路径缓存。每幕一个固定文件，桌面不跟着鼠标重写。
const fs = require('node:fs');
const path = require('node:path');
const stages = new Map([['I','normal'], ['II','right'], ['III','left'], ['IV','iris'], ['V','near']]);

function desktopShortcut({shell, desktop, profile, exe, marks, appId}) {
  const seen = path.join(profile, 'desktop-shortcut.created');
  const link = path.join(desktop, '寞寞.lnk');
  const icons = new Map(Array.from(stages, ([act, name])=>[act,path.join(marks,name+'.ico')]));
  const same = (a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
  let last;

  function update(icon) {
    // 只认这份程序的默认入口。自定图标、参数和其他同名快捷方式都保留。
    const candidate = fs.existsSync(link) ? link : path.join(desktop,'Momo.lnk');
    const existing = fs.lstatSync(candidate,{throwIfNoEntry:false});
    if (existing) {
      if (!existing.isFile()) return;
      const entry = shell.readShortcutLink(candidate);
      if (!same(entry.target,exe) || entry.args || entry.iconIndex ||
          (entry.icon && !same(entry.icon,exe) && ![...icons.values()].some(file=>same(file,entry.icon)))) return;
      if (!entry.icon || !same(entry.icon,icon)) {
        if (!shell.writeShortcutLink(candidate,'update',{icon,iconIndex:0})) throw Error('无法更新桌面图标');
      }
    } else {
      // 玩家删除或移走入口后，切幕、读档和重启都不补建。
      if (fs.existsSync(seen)) return;
      if (!shell.writeShortcutLink(link,'create',{
        target:exe,cwd:path.dirname(exe),description:'寞寞',appUserModelId:appId,icon,iconIndex:0,
      })) throw Error('无法创建桌面快捷方式');
    }
    if (!fs.existsSync(seen)) fs.writeFileSync(seen,'1');
  }

  return act=>{
    if (!icons.has(act) || last===act) return;
    try {
      update(icons.get(act));
      last=act;
    } catch (error) {
      console.warn('寞寞桌面图标未更新',error.code || error.name);
    }
  };
}

module.exports = {desktopShortcut};
