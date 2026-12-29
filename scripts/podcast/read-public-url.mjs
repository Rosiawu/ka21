// Use the same public HTTP client available to the existing podcast capture on Actions.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
export async function readPublicUrl(url, {follow=true}={}) {
  const args=['--silent','--show-error','--fail','--compressed','--proto','=https','--proto-redir','=https','--max-time','25'];
  if(follow) args.push('--location');
  const {stdout}=await run('curl',[...args,'--write-out','%{http_code}',url],{encoding:'buffer',maxBuffer:24*1024*1024});
  const status=stdout.subarray(-3).toString();
  if(status!=='200') throw Error('HTTP '+status+' for '+new URL(url).pathname);
  return stdout.subarray(0,-3);
}
