// Reflect the same held keys used on desktop. The scene owns camera drags and attacks.
export function touchKeys(host) {
  if (!matchMedia('(any-pointer:coarse)').matches && !navigator.maxTouchPoints) return ()=>{};
  const pad=document.createElement('div');
  pad.className='touch-keys';
  const ctrl=new AbortController(),held=new Map();
  const dispatch=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
  const release=id=>{
    if(!held.has(id))return;
    const code=held.get(id);
    held.delete(id);
    if(![...held.values()].includes(code))dispatch(code,false);
  };
  const clear=()=>{for(const id of held.keys())release(id)};
  for(const [code,label] of [['KeyW','W'],['KeyA','A'],['KeyS','S'],['KeyD','D'],
                             ['ArrowUp','↑'],['ArrowDown','↓'],['KeyE','E'],['Tab','Tab']]){
    const key=document.createElement('button');
    key.textContent=label;
    key.dataset.code=code;
    key.onpointerdown=e=>{
      e.preventDefault();
      key.setPointerCapture(e.pointerId);
      held.set(e.pointerId,code);
      dispatch(code,true);
    };
    key.onpointerup=key.onpointercancel=key.onlostpointercapture=e=>release(e.pointerId);
    pad.append(key);
  }
  window.addEventListener('blur',clear,{signal:ctrl.signal});
  host.append(pad);
  return ()=>{clear();ctrl.abort();pad.remove()};
}
