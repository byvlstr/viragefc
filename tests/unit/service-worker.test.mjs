/** The reminders are shown and opened, in an imitation of what a browser gives to the script. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../../src/service-worker.js', import.meta.url), 'utf8');
const NAVIGATE = 'https://viragefc.com/#ouvrir=votes';

function start(pages) {
  const listeners = {};
  const calls = [];
  runInNewContext(script, {
    addEventListener: (name, listener) => (listeners[name] = listener),
    registration: {
      showNotification: async (title, options) => calls.push(['show', title, { ...options }]),
    },
    clients: {
      matchAll: async () => pages,
      openWindow: async (address) => calls.push(['open', address]),
    },
  });
  const send = async (name, event) => {
    let work;
    listeners[name]({ ...event, waitUntil: (promise) => (work = promise) });
    await work;
  };
  return { send, calls };
}

test('a reminder is shown with its text and its link', async () => {
  const { send, calls } = start([]);
  const notification = { title: '5 tifos', body: 'Ouvert', tag: 'votes', navigate: NAVIGATE };
  await send('push', { data: { json: () => ({ web_push: 8030, notification }) } });
  assert.deepEqual(calls, [['show', '5 tifos', { body: 'Ouvert', tag: 'votes', data: NAVIGATE }]]);
});

test('touching it opens the game, or uses the page already open', async () => {
  const notification = { data: NAVIGATE, close() {} };
  const closed = start([]);
  await closed.send('notificationclick', { notification });
  assert.deepEqual(closed.calls, [['open', NAVIGATE]]);

  const seen = [];
  const page = {
    postMessage: ({ address }) => seen.push(address),
    focus: async () => seen.push('focus'),
  };
  const open = start([page]);
  await open.send('notificationclick', { notification });
  assert.deepEqual(seen, [NAVIGATE, 'focus']);
  assert.deepEqual(open.calls, []);
});
