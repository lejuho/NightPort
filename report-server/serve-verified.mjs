import {resolveVerifier} from './verifier-install.mjs';
import {watchSessionReport} from './session-report.mjs';
import { publicOrigin, sessionPayload } from './public-origin.mjs';
import path from 'node:path';
import os from 'node:os';
import { access, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createSession } from './server.mjs';

try {
  const [manifest, portArg = '8787', binary = await resolveVerifier()] = process.argv.slice(2);
  if (!manifest) throw new Error('사용법: node serve-verified.mjs <manifest.json> [포트] [네이티브 검증기 경로]');
  const port = Number(portArg); if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('포트 오류');
  const origin = publicOrigin(process.env.NIGHTPORT_PUBLIC_ORIGIN, port);
  await access(binary, constants.X_OK);
  const QRCode = (await import('qrcode')).default;
  const session = await createSession({ manifestPath: path.resolve(manifest), executable: path.resolve(binary), reportsDir: path.resolve('reports/verified') });
  const reporter = watchSessionReport(session,{lang:process.env.NIGHTPORT_LANG??'en'});
  session.server.on('error', e => { console.error(e.message); process.exitCode = 1; clearTimeout(timer); void reporter.stop(); });
  session.server.listen(port, '127.0.0.1', async () => {
    try {
      const payload = sessionPayload(origin, session);
      const text = JSON.stringify(payload);
      console.log(await QRCode.toString(text, { type: 'terminal', small: true }));
      await QRCode.toFile('session-qr.png', text);
      await writeFile('session.json', text, { mode: 0o600 });
      console.log(origin.startsWith('https:') ? 'HTTPS tunnel: ' + origin : 'USB: adb reverse tcp:' + port + ' tcp:' + port);
      console.log('30-minute session / local PC verifier / reports: ' + session.sessionDir);
    } catch (e) { console.error(e.message); session.server.close(); process.exitCode = 1; }
  });
  const timer = setTimeout(() => session.server.close(), Math.max(1, session.expiresAt - Date.now()));
  session.server.on('close', () => {clearTimeout(timer);void reporter.stop();});
  process.on('SIGINT', () => session.server.close());
  process.on('SIGTERM', () => session.server.close());
} catch (e) { console.error(e.message); process.exitCode = 1; }
