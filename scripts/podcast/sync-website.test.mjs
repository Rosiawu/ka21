import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {load} from 'cheerio';
import {syncWebsite} from './sync-website.mjs';

test('adds new IDs once, preserves editorial pages and selects by publication date',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'podcast-site-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  for(const dir of ['public/dengxiabai','data/dengxiabai']) await fs.cp(dir,path.join(root,dir),{recursive:true});
  const cacheDir=path.join(root,'data/podcast-dashboard');
  await fs.mkdir(cacheDir,{recursive:true});
  const before=JSON.parse(await fs.readFile(path.join(root,'data/dengxiabai/paths.json'),'utf8'));
  const episodeRoutes=before.filter(p=>p.startsWith('/dengxiabai/ep-'));
  const next=1+Math.max(...episodeRoutes.map(p=>Number(p.match(/ep-(\d{1,8})\/$/)?.[1]||0)));
  const episodes=[
    ['1'.repeat(24),`${next}. 农业：农场如何用 AI 育种？`,'9999-01-02'],
    ['2'.repeat(24),`${next+1}. 餐饮：面包房怎样研发新品？`,'9999-01-01'],
    ['3'.repeat(24),'特别节目：跨行业交流','2026-03-01']
  ];
  await fs.writeFile(path.join(cacheDir,'episodes-cache.json'),JSON.stringify({episodes:episodes.map(([id])=>({link:'https://www.xiaoyuzhoufm.com/episode/'+id}))}));
  const get=async id=>{
    const [,title,pubDate]=episodes.find(x=>x[0]===id);
    return {eid:id,pid:'69a44f5aa19c08db64bbd8a7',title,pubDate,description:'嘉宾分享 <真实案例>。',image:{picUrl:'https://example.org/cover.png'},duration:125,enclosure:{url:'https://example.org/a.m4a'}};
  };
  const read=file=>fs.readFile(path.join(root,file),'utf8');
  const page=async slug=>load(await read('public/dengxiabai/'+slug+'index.html'));
  const previous=await read('public/dengxiabai/ep-62/index.html');
  await assert.rejects(syncWebsite(root,get,async()=>{throw Error('cover unavailable')}),/cover unavailable/);
  const cover=async()=>Buffer.from('fixture');
  assert.equal(await syncWebsite(root,get,cover),3);
  assert.equal(await syncWebsite(root,get,cover),0);
  const home=await page(''), archive=await page('episodes/');
  assert.equal(home('.sleeve').attr('href'),`/dengxiabai/ep-${next}/`);
  assert.ok(home('.jacket').attr('src').includes(episodes[0][0]));
  assert.equal(archive('.item').length,episodeRoutes.length+3);
  assert.match(archive('.item').first().text(),/农业/);
  assert.match((await page(`ep-${next}/`))('article').text(),/<真实案例>/);
  assert.equal((await page(`ep-${next}/`))('details').length,0);
  assert.equal((await page('ai-food/'))('.row').first().attr('href'),`/dengxiabai/ep-${next+1}/`);
  assert.equal((await page('ai-agriculture/'))('.row').first().attr('href'),`/dengxiabai/ep-${next}/`);
  assert.ok((await page('ai-practice/'))('a[href="/dengxiabai/ep-'+episodes[2][0]+'/"].row').length);
  assert.equal(await read('public/dengxiabai/ep-62/index.html'),previous);
  const paths=JSON.parse(await read('data/dengxiabai/paths.json'));
  const map=load(await read('public/dengxiabai/sitemap.xml'),{xmlMode:true});
  assert.equal(paths.length,before.length+3+['agriculture','practice'].filter(slug=>!before.includes('/dengxiabai/ai-'+slug+'/')).length);
  assert.deepEqual(map('loc').map((_,x)=>map(x).text()).get(),paths.map(p=>'https://ka21.org'+p));
});
