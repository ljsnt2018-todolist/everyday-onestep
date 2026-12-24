// 알림 보여 주기·누르기만. 파일 저장(캐시)은 넣지 않음: 배포한 새 버전이 바로 보이게
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data?.json() || {}; } catch { d = { body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '우리집 공부', { body: d.body || '', icon: 'img/icon/icon-192.png', lang: 'ko' }));
});

// 누르면 열려 있는 앱 창을 앞으로, 없으면 새로 열기
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list =>
    list.length ? list[0].focus() : self.clients.openWindow('./')));
});
