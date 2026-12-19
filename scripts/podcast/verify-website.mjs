import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { readPublicUrl } from './read-public-url.mjs';
import { setTimeout as delay } from 'node:timers/promises';

const origin='https://ka21.org';
const root='/dengxiabai/';
const paths=JSON.parse(await fs.readFile('data/dengxiabai/paths.json','utf8'));
const home=load(await fs.readFile('public/dengxiabai/index.html','utf8'));
const latest=home('.sleeve').attr('href');
const cover=home('.jacket').attr('src');
async function fetchPublic(path) {
  return readPublicUrl(origin+path,{follow:false});
}
async function html(path){return load((await fetchPublic(path)).toString());}
async function verify(){
  const live=await html(root);
  if(live('.sleeve').attr('href')!==latest || live('.jacket').attr('src')!==cover) throw Error('Homepage cover or episode is stale');
  await fetchPublic(cover);
  const episode=await html(latest);
  if(episode('link[rel="canonical"]').attr('href')!==origin+latest || !episode('audio').attr('src')) throw Error('Episode incomplete');
  for(const tag of episode('.tag').toArray()){
    const topic=await html(episode(tag).attr('href'));
    if(!topic('.row').toArray().some(a=>a.attribs.href===latest)) throw Error('Topic missing latest episode');
  }
  for(const map of [root+'sitemap.xml','/sitemap.xml']){
    const $=load((await fetchPublic(map)).toString(),{xmlMode:true});
    const urls=new Set($('loc').map((_,x)=>$(x).text()).get());
    if(!paths.every(p=>urls.has(origin+p))) throw Error('Missing URLs in '+map);
  }
  console.log('Verified production cover, latest episode, linked topics and',paths.length,'URLs in both sitemaps.');
}
for(let attempt=1; ; attempt++){
  try {await verify();break;}
  catch(error){if(attempt===5) throw error;console.warn(error.message);await delay(10000);}
}
