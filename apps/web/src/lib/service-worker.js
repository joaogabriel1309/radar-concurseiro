// Service worker do PWA: mostra os alertas enviados por Web Push (F6).
self.addEventListener('push', (evento) => {
  if (!evento.data) return;
  const dados = evento.data.json();
  evento.waitUntil(
    self.registration.showNotification(dados.titulo, {
      body: dados.texto,
      icon: '/icon/192',
      badge: '/icon/192',
      data: { url: dados.url },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(self.clients.openWindow(evento.notification.data?.url ?? '/quadro'));
});
