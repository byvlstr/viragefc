/**
 * Runs beside the page, even when the game is closed: shows the reminders sent by the server, and
 * opens the game when one is touched. Published as it is, next to the page.
 */
addEventListener('push', (event) => {
  const { title, navigate, ...options } = event.data.json().notification;
  event.waitUntil(registration.showNotification(title, { ...options, data: navigate }));
});

async function openGame(address) {
  const [page] = await clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!page) {
    await clients.openWindow(address);
    return;
  }
  // The game stays as it is: a tifo can be open in the studio.
  page.postMessage({ address });
  await page.focus();
}

addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openGame(event.notification.data));
});
