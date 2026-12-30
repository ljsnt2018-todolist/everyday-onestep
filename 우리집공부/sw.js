// 알림 보여 주기·누르기만. 파일 저장(캐시)은 넣지 않음: 배포한 새 버전이 바로 보이게
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const DAILY = ['🌙 오늘 정리', '📚 오늘 공부'];

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data?.json() || {}; } catch { d = { body: e.data?.text() || '' }; }
  const title = d.title || '우리집 공부';
  const opt = { body: d.body || '', icon: 'img/icon/icon-192.png', lang: 'ko' };
  // 매일 오는 두 알림은 새것이 전날 것을 바꿈. 제목은 update_push.sql 의 push_kids_evening·push_parents_evening 과 글자까지 같아야 함
  if (DAILY.includes(title)) Object.assign(opt, { tag: title, renotify: true }); // renotify 는 tag 없으면 오류
  e.waitUntil(self.registration.showNotification(title, opt));
});

// 누르면 열려 있는 앱 창을 앞으로, 없으면 새로 열기
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list =>
    list.length ? list[0].focus() : self.clients.openWindow('./')));
});
