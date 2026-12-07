import path from 'node:path';
import os from 'node:os';
import { access, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createSession } from './server.mjs';

try {
  const [manifest, portArg = '8787', binary = path.join(os.homedir(), '.cache/nightport-native-verifier/target/release/nightport-native-verifier')] = process.argv.slice(2);
  if (!manifest) throw new Error('사용법: node serve-verified.mjs <manifest.json> [포트] [네이티브 검증기 경로]');
  const port = Number(portArg); if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('포트 오류');
  await access(binary, constants.X_OK);
  const QRCode = (await import('qrcode')).default;
  const session = await createSession({ manifestPath: path.resolve(manifest), executable: path.resolve(binary), reportsDir: path.resolve('reports/verified') });
  session.server.on('error', e => { console.error(e.message); process.exitCode = 1; });
  session.server.listen(port, '127.0.0.1', async () => {
    try {
      const payload = { protocol: 'midnight-mobile-test/2', base: `http://127.0.0.1:${port}${session.prefix}`, bundleHash: session.bundleHash, expiresAt: session.expiresAt };
      const text = JSON.stringify(payload);
      console.log(await QRCode.toString(text, { type: 'terminal', small: true }));
      await QRCode.toFile('session-qr.png', text);
      await writeFile('session.json', text, { mode: 0o600 });
      console.log(`USB: adb reverse tcp:${port} tcp:${port}\n30분 세션 / PC 네이티브 검증 활성화\n보고서: ${session.sessionDir}`);
    } catch (e) { console.error(e.message); session.server.close(); process.exitCode = 1; }
  });
  const timer = setTimeout(() => session.server.close(), Math.max(1, session.expiresAt - Date.now()));
  session.server.on('close', () => clearTimeout(timer));
  process.on('SIGINT', () => session.server.close());
} catch (e) { console.error(e.message); process.exitCode = 1; }
