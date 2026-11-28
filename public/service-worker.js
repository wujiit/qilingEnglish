// 记词猫 - Service Worker 自注销与缓存清理脚本
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    self.registration.unregister().then(() => self.clients.claim())
  )
})
