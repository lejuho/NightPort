import {prepareUsb} from '../report-server/usb-connection.mjs';
import {environmentDoctor,formatEnvironment} from '../report-server/environment-doctor.mjs';
import {spawn} from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {access} from 'node:fs/promises';

export function options(args) {
  const out={fixture:'map',usb:false};
  for(let i=0;i<args.length;i++) {
    const a=args[i];
    if(a==='--usb')out.usb=true;
    else if(['--fixture','--manifest','--origin','--serial'].includes(a)) {
      if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value: '+a);
      out[a.slice(2)]=args[++i];
    }else throw Error('Unknown option: '+a);
  }
  if(out.serial&&!out.usb)throw Error('--serial requires --usb');
  if(out.usb&&out.origin)throw Error('--usb and --origin cannot be combined');
  if(!['nullifier','rollback','membership','merkle','map','map-lifecycle','private-counter','scenario','multicircuit','hello'].includes(out.fixture))throw Error('Unknown fixture');
  return out;
}
export function tunnelOrigin(data) {
  const urls=(data.tunnels??[]).filter(t=>t.proto==='https'&&/^https:\/\//.test(t.public_url??'')&&/^(?:http:\/\/)?(?:localhost|127\.0\.0\.1):8787\/?$/.test(t.config?.addr??'')).map(t=>t.public_url);
  if(urls.length!==1)throw Error('Waiting for one HTTPS tunnel to port 8787');
  const u=new URL(urls[0]);
  if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Invalid tunnel origin');
  return u.origin;
}
async function freePort(port) {
  await new Promise((resolve,reject)=>{
    const s=net.createServer();s.once('error',()=>reject(Error(`Port ${port} is occupied. Stop the existing server/ngrok first.`)));
    s.listen(port,'127.0.0.1',()=>s.close(resolve));
  });
}
async function main() {
  if(process.platform==='win32')throw Error('Run this command in WSL, or use scripts/dev.ps1');
  const opt=options(process.argv.slice(2));
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const report=path.join(root,'report-server');
  const script=path.join(report,`build-${opt.fixture}.sh`);
  const manifest=opt.manifest?path.resolve(opt.manifest):null;
  await access(manifest??script);
  const readiness=await environmentDoctor({transport:opt.usb?'usb':opt.origin?'origin':'ngrok',compile:!manifest});
  console.log(formatEnvironment(readiness,process.env.NIGHTPORT_LANG??'en'));
  if(readiness.status==='BLOCKED')throw Error('Environment check blocked startup. Fix FAIL items and retry. / FAIL 항목을 해결한 뒤 다시 실행하세요.');
  await freePort(8787);
  if(opt.usb){const usb=prepareUsb({serial:opt.serial});console.log('USB_READY '+usb.serial+' / tcp:8787 -> tcp:8787');}
  let tunnel,job,stopping=false;
  const stop=()=>{stopping=true;for(const p of [job,tunnel])if(p?.pid){try{process.kill(-p.pid,'SIGTERM');}catch{}}};
  process.on('SIGINT',stop);process.on('SIGTERM',stop);
  const launch=(exe,args,stdio)=>spawn(exe,args,{cwd:report,env,stdio,detached:true});
  const env={...process.env};delete env.NIGHTPORT_PUBLIC_ORIGIN;
  try {
    if(opt.origin)env.NIGHTPORT_PUBLIC_ORIGIN=opt.origin;
    else if(!opt.usb) {
      await freePort(4040);
      console.log('Starting ngrok. Existing ngrok authentication is required.');
      tunnel=launch('ngrok',['http','8787','--log','stdout','--log-format','json'],['ignore','pipe','pipe']);
      let error,exited=false,details='';
      tunnel.on('error',e=>{error=e;});tunnel.on('exit',()=>{exited=true;});
      const collect=b=>{details=(details+b.toString()).slice(-6000);};
      tunnel.stdout.on('data',collect);tunnel.stderr.on('data',collect);
      for(let i=0;i<60&&!stopping;i++) {
        if(error)throw Error('ngrok could not start: '+error.message);
        if(exited)throw Error('ngrok exited. Check installation/authentication with ngrok http 8787.\n'+details);
        try {
          const r=await fetch('http://127.0.0.1:4040/api/tunnels',{signal:AbortSignal.timeout(800)});
          if(r.ok){env.NIGHTPORT_PUBLIC_ORIGIN=tunnelOrigin(await r.json());break;}
        }catch{}
        await new Promise(r=>setTimeout(r,500));
      }
      if(stopping)return;
      if(!env.NIGHTPORT_PUBLIC_ORIGIN)throw Error('ngrok HTTPS URL was not available within 30 seconds. Default local inspection API on port 4040 is required.');
      console.log('HTTPS: '+env.NIGHTPORT_PUBLIC_ORIGIN);
    }
    if(stopping)return;
    console.log('Preparing test session. Ctrl+C stops the server and the tunnel started here.');
    job=manifest?launch('node',['serve-verified.mjs',manifest,'8787'],'inherit'):launch('bash',[script],'inherit');
    // A lost tunnel must not leave a misleading live QR/server behind.
    tunnel?.once('exit',()=>{if(!stopping){console.error('ngrok disconnected; stopping this session.');process.exitCode=1;stop();}});
    const code=await new Promise((resolve,reject)=>{job.once('error',reject);job.once('exit',c=>resolve(c));});
    if(!stopping)process.exitCode=code??1;
  }finally {
    stop();process.off('SIGINT',stop);process.off('SIGTERM',stop);
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
