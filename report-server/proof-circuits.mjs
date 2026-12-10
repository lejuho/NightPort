// Pure helpers stay in the generated JavaScript but have no proving artifacts.
export function splitCircuits(info) {
  const all=info.circuits;
  const safe=n=>typeof n==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(n)&&!['__proto__','prototype','constructor'].includes(n);
  if(!Array.isArray(all)||!all.length||all.length>128||all.some(c=>!safe(c.name)||!Array.isArray(c.arguments)||!((c.pure===false&&c.proof===true)||(c.pure===true&&c.proof===false)))||new Set(all.map(c=>c.name)).size!==all.length)
    throw Error('Supported layout: impure proof circuits and pure non-proof helpers only');
  const circuits=all.filter(c=>!c.pure),pureCircuits=all.filter(c=>c.pure);
  if(circuits.length<1||circuits.length>16)throw Error('Supported layout: 1..16 impure proof circuits');
  return {circuits,pureCircuits};
}
