// 只把还开着的直播间带回前台。玩家关了网页就结束。
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    const room = tabs.find(tab => new URL(tab.url).pathname === new URL(self.registration.scope).pathname);
    if (room) await room.focus();
  })());
});
