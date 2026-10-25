// Read-only HTTP smoke checks. Does not create users, events, or research data.
import {setTimeout as delay} from 'node:timers/promises';
const base = process.env.BOOKEASE_URL;
if (!base) { console.error('Set BOOKEASE_URL=http://localhost:3000'); process.exit(2); }
const u=new URL(base);
if(!['http:','https:'].includes(u.protocol)) throw Error('Only HTTP(S) URLs allowed');
const checks = [ ['Homepage','/'], ['Login','/login'], ['Registration','/register'], ['Books','/api/books'], ['Recommended books (unauthenticated)','/api/books/recommended'] ];
let failed=0;
for (const [name,path] of checks) {
  try {
    const response=await fetch(new URL(path,u),{redirect:'manual',signal:AbortSignal.timeout(8000)});
    const ok=response.status<500;
    console.log(`${ok?'PASS':'FAIL'} ${name}: HTTP ${response.status} ${path}${response.status===404?' (check actual route)':''}`);
    if(!ok) failed++;
  } catch(e) { console.log(`FAIL ${name}: ${e.message}`); failed++; }
  await delay(80);
}
console.log(`Smoke test: ${checks.length-failed}/${checks.length} endpoints responded without server error.`);
if(failed) process.exitCode=1;
