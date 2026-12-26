/** The server of the season. The game works without it. */
const SERVER = 'https://viragefc.alwaysdata.net';
const MAX_WAIT = 15_000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

/** The test version of the game is on the server itself. */
const server = LOCAL_HOSTS.includes(location.hostname) ? location.origin : SERVER;

/**
 * Calls the server. `body` is sent in JSON, `file` is a Blob. Returns the answer, or a Blob when
 * `isFile` is set. Throws an error whose `code` says why:
 * 'unreachable', 'limit', 'code'…
 */
export async function callServer(path, options = {}) {
  const { method = 'GET', body, file, cardCode, isFile } = options;
  let response;
  let content;
  try {
    response = await fetch(`${server}/api/${path}`, {
      method,
      headers: {
        ...(body && { 'content-type': 'application/json' }),
        ...(cardCode && { authorization: `Bearer ${cardCode}` }),
      },
      body: file ?? (body && JSON.stringify(body)),
      signal: AbortSignal.timeout(MAX_WAIT),
    });
    content = await (isFile && response.ok ? response.blob() : response.json());
  } catch {
    throw Object.assign(new Error('Server unreachable'), { code: 'unreachable' });
  }
  if (!response.ok) {
    throw Object.assign(new Error(`Server: ${content.error}`), { code: content.error });
  }
  return content;
}
