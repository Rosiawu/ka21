import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import sharp from 'sharp';

const base = '/dengxiabai/';
const origin = 'https://ka21.org';
const showId = '69a44f5aa19c08db64bbd8a7';
const topics = [
  ['food', '餐饮', /餐饮|餐厅|烘焙|面包房|菜品研发/g],
  ['industry', '制造业', /制造业|工业AI|工业 AI|工业机器人|机床|产线|智能制造/g],
  ['law', '法律', /律师|律所|法律|法务|合同审查/g],
  ['education', '教育', /教育|学校|教研|教师|课堂|教学/g],
  ['commerce', '跨境电商', /跨境电商|跨境零售|海外独立站|跨境卖家/g],
  ['film', '影视', /影视|短剧|导演|纪录片|电影制作/g],
  ['energy', '能源', /油气|油田|能源|电力|光伏/g],
  ['finance', '金融与财会', /金融|财会|审计|基金公司|会计师/g],
  ['research', '用户研究', /用户研究|用研|用户访谈|市场调研/g],
  ['marketing', '营销', /营销|品牌传播|广告投放|搜索获客|\bGEO\b/gi],
  ['health', '医疗健康', /医疗|医院|临床|制药|医药/g],
  ['agriculture', '农业', /农业|育种|农场|农作物/g],
  ['logistics', '物流', /物流|货运|仓储/g],
  ['retail', '零售', /零售|商超|便利店/g],
  ['hr', '人力资源', /人力资源|招聘|人事管理/g],
  ['architecture', '建筑', /建筑设计|建筑业|施工现场/g],
  ['games', '游戏', /游戏开发|游戏制作|游戏行业|游戏引擎/g],
];
const crossIndustry = ['practice', '跨行业实践'];
const xml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const meta = ($, data) => $('script[type="application/ld+json"]').text(JSON.stringify(data).replaceAll('<', '\\u003c'));
const date = value => new Date(value).toISOString();
const episodeId = url => new URL(url).pathname.match(/^\/episode\/([a-f0-9]{24})\/?$/)?.[1];
function classify(title, intro) {
  const score = (text, regex) => (text.match(regex) || []).length;
  const scored = topics.map(topic => ({ topic, weight: score(title, topic[2]) * 5 + Math.min(4, score(intro, topic[2])) }));
  const best = Math.max(...scored.map(x => x.weight));
  const matches = scored.filter(x => x.weight >= Math.max(2, best * 0.6)).sort((a,b) => b.weight-a.weight);
  return matches.length ? matches.slice(0,3).map(x => x.topic) : [crossIndustry];
}
function httpsMedia(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw Error('Invalid podcast media URL');
  return parsed.href;
}
async function getPublished(id) {
  const response = await fetch('https://www.xiaoyuzhoufm.com/episode/' + id, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw Error('Episode request: HTTP ' + response.status);
  const $ = load(await response.text());
  return JSON.parse($('#__NEXT_DATA__').text()).props.pageProps.episode;
}
async function getCover(url) {
  const response = await fetch(httpsMedia(url), { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw Error('Cover request: HTTP ' + response.status);
  return sharp(Buffer.from(await response.arrayBuffer())).resize(720,720,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer();
}
function setPage($, route, title, description, data) {
  $('title').text(title + '｜灯下白');
  $('meta[name="description"]').attr('content', description);
  $('link[rel="canonical"]').attr('href', origin + route);
  meta($, { '@context':'https://schema.org', ...data });
}
export async function syncWebsite(root=process.cwd(), readEpisode=getPublished, readCover=getCover) {
  const read = f => fs.readFile(path.join(root,f),'utf8');
  const manifest = 'data/dengxiabai/paths.json';
  const routes = new Set(JSON.parse(await read(manifest)));
  const cache = JSON.parse(await read('data/podcast-dashboard/episodes-cache.json')).episodes;
  const documents = new Map(), changes = new Map(), published = new Map();
  const file = route => 'public' + route + 'index.html';
  async function doc(route) {
    if (!documents.has(route)) documents.set(route,load(await read(file(route))));
    return documents.get(route);
  }
  for (const route of routes) {
    if (!route.startsWith(base+'ep-')) continue;
    const $ = await doc(route);
    const info = JSON.parse($('script[type="application/ld+json"]').text());
    published.set(episodeId(info.sameAs), {route, time:Date.parse(info.datePublished)});
  }
  const missing = [...new Set(cache.map(e=>episodeId(e.link)))].filter(id=>!published.has(id));
  if (!missing.length) { console.log('Podcast website current:',published.size,'published episodes.');return 0; }
  if (missing.includes(undefined)) throw Error('Missing Xiaoyuzhou episode ID');
  const home = await doc(base), archive = await doc(base+'episodes/');
  const pending = [];
  for (const id of missing) {
    const e = await readEpisode(id);
    if (e?.eid!==id || (e.pid || e.podcast?.pid)!==showId || !e.title || !e.description?.trim()) throw Error('Incomplete or unrelated episode: '+id);
    const time = date(e.pubDate), audio = httpsMedia(e.enclosure.url);
    const artwork = e.image?.picUrl || e.podcast?.image?.picUrl;
    const cover = base+'assets/covers/'+id+'.webp';
    changes.set('public'+cover,await readCover(artwork));
    pending.push({id,e,time,audio,cover});
  }
  const template = (await doc(base+'ep-62/')).html();
  const topicTemplate = (await doc(base+'ai-food/')).html();
  const times = new Map([...published.values()].map(v=>[v.route,v.time]));
  for (const {id,e,time,audio,cover} of pending.sort((a,b)=>a.time.localeCompare(b.time))) {
    const match = /^(?:EP\s*|Vol\.?\s*|第\s*)?(\d+)\s*(?:期|[.．、:：])\s*/i.exec(e.title);
    const number = match ? Number(match[1]) : null;
    const title = e.title.slice(match?.[0].length || 0).trim() || e.title;
    const label = number ? 'EP '+String(number).padStart(2,'0') : '特别节目';
    let route = base+'ep-'+(number ? String(number).padStart(2,'0') : id)+'/';
    if(routes.has(route)) route = base+'ep-'+id+'/';
    const paragraphs = e.description.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const intro = e.description.split(/主持人[：:｜]|本节目由/)[0].slice(0,900);
    const summary = paragraphs.find(x=>x.length>=32 && !/主持人|本节目由/.test(x))?.slice(0,160) || title;
    const matched = classify(title,intro);
    const $ = load(template);
    const structured = {'@type':'PodcastEpisode',name:title,datePublished:time,description:summary,sameAs:'https://www.xiaoyuzhoufm.com/episode/'+id,associatedMedia:{'@type':'AudioObject',contentUrl:audio},partOfSeries:{'@type':'PodcastSeries',name:'灯下白'}};
    if(number) structured.episodeNumber = number;
    setPage($,route,title,summary,structured);
    const imageAlt = label+' '+title+' 节目封面';
    $('.ephead h1').text(title);
    $('.ephead small').text(['节目档案　 /　'+label,time.slice(0,10),e.duration ? Math.round(e.duration/60)+' 分钟' : ''].filter(Boolean).join('　 ·　 '));
    $('.epart').attr({src:cover,alt:imageAlt});
    $('.ephead .tag').remove();
    $('.ephead p a').attr('href',structured.sameAs);
    $('audio').attr('src',audio);
    $('details').remove();
    $('article p').remove();
    for(const p of paragraphs) $('article').append($('<p>').text(p));
    times.set(route,Date.parse(time));
    function insertChronologically(list, entry, fallback) {
      const older=list.toArray().find(el=>times.get(el.attribs.href || archive(el).find('a').attr('href'))<=times.get(route));
      if(older) list.filter((_,el)=>el===older).before(entry);
      else if(list.length) list.last().after(entry);
      else fallback.before(entry);
    }
    const row = '<a class="row" href="'+route+'"><small>'+label+'</small><strong>'+xml(title)+'</strong><i>↗</i></a>';
    for(const [slug,name] of matched) {
      const topic = base+'ai-'+slug+'/';
      if(!routes.has(topic)){
        const page=load(topicTemplate), heading='AI × '+name;
        const description='《灯下白》关于'+name+'的访谈，按发布时间整理。';
        setPage(page,topic,heading+'播客访谈',description,{'@type':'CollectionPage',name:heading,description});
        page('.rule').first().find('span').text('FIELD INDEX　/　'+name);
        page('.topichead h1').text(heading);
        page('.topichead h2').text(name+'里，谁已经用上了 AI？');
        page('.topichead p').text(description);
        page('main > .row').remove();
        page('.topiccover').attr('href',route).find('img').attr({src:cover,alt:imageAlt});
        page('.topiccover small').text('本专题选听　 /　'+label+'　↗');
        home('.topics').append('<a class="topicline" href="'+topic+'"><span class="tn">'+name+'</span><span class="tq">'+name+'里的 AI 实践访谈</span><span class="arrow">↗</span></a>');
        documents.set(topic,page);routes.add(topic);
      }
      const page=await doc(topic);
      insertChronologically(page('main > .row'),row,page('.invite'));
      page('.rule').last().find('span').text(page('main > .row').length+' 期');
      changes.set(file(topic),page.html());
      $('.ephead p').before($('<a class="tag">').attr('href',topic).text('AI＋'+name));
    }
    insertChronologically(archive('.item'),'<div class="item" data-tags="'+matched.map(x=>'AI＋'+x[1]).join(' ')+'">'+row+'</div>',archive('main script'));
    if(times.get(route)>=times.get(home('.sleeve').attr('href'))){
      home('.sleeve').attr({href:route,'aria-label':'打开最新一期，'+title});
      home('.jacket').attr({src:cover,alt:imageAlt});
      home('.sleevehead span').text(time.slice(0,7)+'　/　'+label);
      home('.sleevefoot span').text(title);
    }
    changes.set(file(route),$.html());routes.add(route);
    console.log(label,title,'→',matched.map(x=>x[1]).join('、'));
  }
  const count=archive('.item').length;
  if(count!==published.size+pending.length) throw Error('Archive coverage mismatch');
  archive('#count').text(count+' 期访谈');
  const archiveTitle='全部 '+count+' 期节目';
  archive('title').text(archiveTitle+'｜灯下白');
  const info=JSON.parse(archive('script[type="application/ld+json"]').text());meta(archive,{...info,name:archiveTitle});
  changes.set(file(base),home.html());changes.set(file(base+'episodes/'),archive.html());
  const ordered=[...routes].sort();
  changes.set(manifest,JSON.stringify(ordered,null,2)+'\n');
  changes.set('public'+base+'sitemap.xml','<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+ordered.map(r=>'<url><loc>'+origin+r+'</loc></url>').join('')+'</urlset>');
  for(const [name,body] of changes){
    const dest=path.join(root,name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,body);
  }
  return pending.length;
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) await syncWebsite();
