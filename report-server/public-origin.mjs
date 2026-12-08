export function publicOrigin(value, port) {
  if(value === undefined || value === '')return `http://127.0.0.1:${port}`;
  if(typeof value !== 'string' || value !== value.trim() || !/^https:\/\/[A-Za-z0-9.-]+(?::[0-9]+)?\/?$/.test(value))throw Error('NIGHTPORT_PUBLIC_ORIGIN must be an HTTPS origin, without path, credentials, query or fragment');
  const url=new URL(value);
  if(!url.hostname || url.username || url.password || url.pathname!=='/' || url.search || url.hash || url.port==='0')throw Error('Invalid public origin');
  return url.origin;
}
export function sessionPayload(origin, session) {
  if(!/^\/s\/[0-9a-f]{64}$/.test(session.prefix))throw Error('Invalid session prefix');
  return {protocol:'midnight-mobile-test/2',base:origin+session.prefix,bundleHash:session.bundleHash,expiresAt:session.expiresAt};
}
