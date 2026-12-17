/* API Atlas — a self-contained offline directory. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {catalog,categories,icons,earth,notices}=JSON.parse($('bundle').textContent);
const {entries:rows,source,stats}=catalog;
const core=AtlasCore, byId=new Map(rows.map(r=>[r.id,r])), index=core.prepare(rows,categories);
const api=rows.filter(r=>r.kind==='api'), mcp=rows.filter(r=>r.kind==='mcp');
const root='https://github.com/'+source.repository+'/blob/'+source.commit+'/README.md';
const settings='api-atlas:v2:', perPage=18;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(key,s=18)=>'<svg aria-hidden="true" focusable="false" width="'+s+'" height="'+s+'" viewBox="0 0 24 24">'+(icons[key]||icons.layers)+'</svg>';
function read(k,d){try{return JSON.parse(localStorage.getItem(settings+k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem(settings+k,JSON.stringify(v));return true}catch{return false}}
const stored=read('saved',[]);
const saved=new Set((Array.isArray(stored)?stored:[]).filter(id=>byId.has(id))), comparison=new Set();
let fi=read('lang','en')==='fi', light=read('theme','dark')==='light', list=read('layout','grid')==='list';
let view='api',f=core.reset(),page=1,filtered=[],detailId='',drawer='',toastTimer;
const t=(en,suomi)=>fi?suomi:en;
const num=n=>n.toLocaleString(fi?'fi-FI':'en-US');
const cat=k=>fi?categories[k]?.[1]||(k==='MCP servers'?'MCP-palvelimet':k):k;
const auth=a=>({none:t('No auth','Ei tunnistusta'),apiKey:t('API key','API-avain')})[a]||a;
const tri=a=>({yes:t('Yes','Kyllä'),no:t('No','Ei'),unknown:t('Unknown','Ei tiedossa')})[a]||'—';
const named=s=>' aria-label="'+escape(s)+'" title="'+escape(s)+'"';
const link=(url,body,cls='')=>/^https?:\/\//i.test(url)?'<a class="'+cls+'" href="'+escape(url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+body+'</a>':'';
const action=(a,body,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-act="'+a+'" '+attrs+'>'+body+'</button>';
const ib=(a,i,label,cls='',attrs='',size=18)=>action(a,icon(i,size),'iconbtn '+cls,named(label)+attrs);
const selected=yes=>' aria-pressed="'+(!!yes)+'"';
const dataId=r=>' data-id="'+escape(r.id)+'"';
const categoryCounts=counts(api.flatMap(r=>r.categories)), registryCounts=counts(mcp.flatMap(r=>r.registries.map(o=>o.name)));
function counts(keys){
  const values=new Map();
  for(const key of keys)values.set(key,(values.get(key)||0)+1);
  return [...values].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'en'));
}
function toast(msg){
  clearTimeout(toastTimer);
  const el=$('toast');
  ($('modal').open?$('modal'):document.body).append(el);
  el.textContent=msg;el.hidden=false;toastTimer=setTimeout(()=>{el.hidden=true},2600);
}
function top(){
  $('nav').innerHTML=[['api','layers',t('APIs','API:t')],['mcp','boxes',t('MCP servers','MCP-palvelimet')],['saved','bookmark',t('Saved','Tallennetut')]].map(([k,i,label])=>
    action('view',icon(i,17)+label+(k==='saved'&&saved.size?'<b>'+num(saved.size)+'</b>':''),'navitem','data-view="'+k+'" '+(view===k?'aria-current="page"':''))).join('');
  $('utility').innerHTML=action('language',t('FI','EN'),'iconbtn lang',named(t('Vaihda suomeksi','Switch to English')))+
    ib('theme',light?'moon':'sun',light?t('Dark theme','Tumma teema'):t('Light theme','Vaalea teema'))+
    '<span class="divider"></span>'+action('source',icon('github',18)+'<span>'+t('Source','Lähde')+'</span>','source',named(t('Source and licenses','Lähde ja lisenssit')));
}
function hero(){
  const isMcp=view==='mcp',isSaved=view==='saved';
  $('title').textContent=isSaved?t('Saved listings','Tallennetut kohteet'):isMcp?t('Explore MCP servers','Selaa MCP-palvelimia'):t('Explore public APIs','Selaa julkisia rajapintoja');
  const metrics=[num(api.length)+t(' APIs',' rajapintaa'),num(categoryCounts.length)+t(' categories',' luokkaa'),num(mcp.length)+t(' MCP servers',' MCP-palvelinta')];
  if(isMcp)metrics.unshift(metrics.pop());
  $('caption').textContent=isSaved?t('Saved in this browser. Export a copy to take it with you.','Tallennettu tähän selaimeen. Voit viedä listan tiedostoon.'):metrics.join('   ·   ');
  const p=isSaved?t('Search saved listings','Hae tallennetuista'):isMcp?t('Search MCP servers, tools or registries','Hae MCP-palvelimia, työkaluja tai rekistereitä'):t('Search APIs, categories or keywords','Hae rajapintoja, luokkia tai hakusanoja');
  $('search').placeholder=p;
  $('search').setAttribute('aria-label',p);
  $('search-clear').innerHTML=icon('x');$('search-clear').setAttribute('aria-label',t('Clear search','Tyhjennä haku'));
  $('search').value=f.query;
}
function sidebar(){
  const reg=view==='mcp';
  $('workspace').classList.toggle('noside',view==='saved');
  $('sidebar').hidden=view==='saved';
  if(view==='saved')return;
  const title=reg?t('Registries','Rekisterit'):t('Categories','Luokat');
  $('category-heading').textContent=title;
  $('cat-toggle').innerHTML=icon($('catfind').hidden?'search':'x',17);
  $('cat-toggle').setAttribute('aria-label',t('Filter ','Rajaa — ')+title.toLowerCase());
  $('cat-toggle').setAttribute('aria-expanded',!$('catfind').hidden);
  $('category-search').placeholder=title;
  $('category-search').setAttribute('aria-label',title);
  const current=reg?f.registry:f.category;
  const all=reg?t('All registries','Kaikki rekisterit'):t('All categories','Kaikki luokat');
  const q=$('category-search').value.toLowerCase().trim();
  const options=(reg?registryCounts:categoryCounts).filter(([k])=>[k,cat(k)].some(s=>s.toLowerCase().includes(q)));
  const label=k=>k?(reg?k:cat(k)):all;
  const arr=[['',reg?mcp.length:api.length],...options];
  $('cats').innerHTML=arr.map(([k,n])=>action('category',icon(k?(reg?'package':categories[k][0]):'layout-grid',17)+'<span>'+escape(label(k))+'</span><small>'+num(n)+'</small>','category','data-key="'+escape(k)+'" title="'+escape(label(k))+'"'+selected(k===current))).join('');
}
function selectBox(key,label,pairs,style='',prefix=''){
  const option=pairs.find(x=>x[0]===f[key]);
  return '<label class="picker '+style+(f[key]?' picked':'')+'">'+prefix+'<span>'+escape(option?.[1]||label)+'</span>'+icon('chevron-down',15)+
    '<select data-filter="'+key+'" aria-label="'+escape(label)+'">'+pairs.map(([v,n])=>'<option value="'+escape(v)+'"'+(f[key]===v?' selected':'')+'>'+escape(n)+'</option>').join('')+'</select></label>';
}
function toolbar(){
  const isMcp=view==='mcp', isSaved=view==='saved';
  const label=t('Auth','Tunnistus'), authOpts=['none','apiKey','OAuth',...(isMcp?[]:['User-Agent','X-Mashape-Key'])];
  const yn=key=>selectBox(key,key.toUpperCase(),[['',key.toUpperCase()],...['yes','no','unknown'].map(x=>[x,key.toUpperCase()+' · '+tri(x)])]);
  const quick=t('No auth, HTTPS and CORS marked yes','Ei tunnistusta, HTTPS ja CORS merkitty tuetuiksi');
  const categoryLabel=isMcp?t('All registries','Kaikki rekisterit'):t('All categories','Kaikki luokat');
  const mobile=isSaved?'':selectBox(isMcp?'registry':'category',categoryLabel,[['',categoryLabel],...(isMcp?registryCounts:categoryCounts).map(([v,n])=>[v,cat(v)+' ('+num(n)+')'])],'mobile-only',icon('layers',16));
  const order=t('Sort by','Järjestä');
  $('toolbar').innerHTML=mobile+'<div class="filter-pack">'+
    (isSaved?selectBox('type',t('Type','Tyyppi'),[['',t('All types','Kaikki')],['api','API'],['mcp','MCP']]):'')+
    selectBox('auth',label,[['',label],...authOpts.map(x=>[x,auth(x)])])+
    (isMcp?selectBox('transport',t('Transport','Yhteys'),[['',t('Transport','Yhteys')],['HTTP','HTTP'],['stdio','stdio']]):
    isSaved?'':yn('https')+yn('cors')+action('quick',icon('zap',15)+t('No key + CORS','Ilman avainta + CORS'),'pill quick',named(quick)+selected(core.quickActive(f))))+
    '</div><div class="tools">'+selectBox('sort',order,[['',f.query.trim()?t('Relevance','Osuvuus'):t('Featured','Poiminnat')],['az','A–Z'],['za','Z–A'],['source',t('Source order','Lähdejärjestys')]],'sort',icon('arrow-up-down',16))+
    '<div class="layouts">'+ib('grid','layout-grid',t('Grid view','Ruudukko'),'',selected(!list),16)+ib('list','list',t('List view','Lista'),'',selected(list),18)+'</div>'+
    action('export',icon('download',16)+t('Export','Vie'),'primary','id="export"')+'</div>';
}
const featured={
  'Open-Meteo':['cloud-sun','gold'],'GitHub':['github','white'],'NASA':['rocket','violet'],'REST Countries':['earth','teal'],
  'Spotify':['audio-lines','green'],'Open Library':['book-open','coral'],'Frankfurter':['coins','gold'],'Unsplash':['camera','blue'],
  'JSONPlaceholder':['braces','violet'],'OpenAlex':['graduation-cap','teal'],'Open Food Facts':['utensils','green'],'OpenWeatherMap':['cloud-sun','gold']
};
function avatar(r){
  const [i,tone]=Object.hasOwn(featured,r.name)?featured[r.name]:[categories[r.categories[0]]?.[0]||'boxes',['gold','blue','teal','coral','violet','green'][parseInt(r.id.slice(-3),16)%6]];
  return '<span class="avatar '+tone+'">'+icon(i,25)+'</span>';
}
function identity(r,open){
  let group=r.kind==='mcp'?r.transport.join(' + '):cat(f.category||(r.name==='Open-Meteo'?'Weather':r.categories[0]));
  if(view==='saved')group=r.kind.toUpperCase()+' · '+group;
  return avatar(r)+'<div class="identity">'+(open?action('detail',escape(r.name),'entry-title',dataId(r)+' title="'+escape(r.name)+'"'):'<strong>'+escape(r.name)+'</strong>')+
    '<span lang="'+(fi?'fi':'en')+'">'+escape(group)+'</span></div>';
}
function bookmark(r){
  const on=saved.has(r.id);
  return ib('save','bookmark',(on?t('Unsave ','Poista tallennus '):t('Save ','Tallenna '))+r.name,'mark',dataId(r)+selected(on),19);
}
function indicator(k,v){
  return '<span class="indicator '+v+'"'+named(k+' · '+tri(v))+'>'+icon(v==='yes'?'circle-check':v==='no'?'circle-x':'circle-question-mark',14)+k+'</span>';
}
function card(r){
  const picked=comparison.has(r.id);
  const meta=r.kind==='api'?indicator('HTTPS',r.https)+indicator('CORS',r.cors):'<span class="indicator">'+icon('server',14)+t('MCP server','MCP-palvelin')+'</span>';
  return '<article class="card'+(picked?' comparing':'')+'" data-row="'+r.id+'"><div class="card-head">'+identity(r,true)+bookmark(r)+'</div>'+
    '<p class="description" lang="en">'+escape(r.description)+'</p><div class="meta"><span class="auth" title="'+escape(auth(r.auth))+'">'+icon(r.auth==='none'?'unlocked':'key-round',13)+escape(auth(r.auth))+'</span>'+meta+
    ib('pick',picked?'check':'git-compare-arrows',(picked?t('Remove from comparison','Poista vertailusta'):t('Compare','Vertaa'))+' · '+r.name,'pick',dataId(r)+selected(picked),17)+'</div></article>';
}
function results(){
  const base=view==='api'?api:view==='mcp'?mcp:rows.filter(r=>saved.has(r.id));
  filtered=core.matches(base,index,f);
  const total=filtered.length, pages=Math.max(1,Math.ceil(total/perPage));
  page=Math.min(page,pages);
  const start=(page-1)*perPage;
  const active=Object.entries(f).some(([k,v])=>k!=='sort'&&v.trim());
  $('search-clear').hidden=!f.query;$('slash').hidden=!!f.query;
  $('export').disabled=!total;
  $('entries').className=list?'list':'grid';
  $('filter-summary').hidden=!active;
  const message=num(total)+t(total===1?' result':' results',' hakutulosta');
  $('count-live').textContent=message;
  $('filter-summary').innerHTML='<strong>'+message+'</strong>'+(f.category||f.registry?'<span>· '+escape(cat(f.category||f.registry))+'</span>':'')+action('reset',t('Clear filters','Nollaa suodattimet')+icon('x',15),'reset');
  const empty=view==='saved'&&!saved.size;
  $('entries').innerHTML=total?filtered.slice(start,start+perPage).map(card).join(''):
    '<div class="empty">'+icon(empty?'bookmark':'search-x',35)+'<h2>'+(empty?t('Your saved list is empty','Ei vielä tallennuksia'):t('No matching listings','Ei hakutuloksia'))+'</h2><p>'+
    (empty?t('Use the bookmark on an API or MCP server to save it here.','Lisää rajapinta tai MCP-palvelin kirjanmerkillä.'):t('Try a different search or remove a filter.','Vaihda hakusanaa tai poista suodatin.'))+'</p>'+
    (empty?action('home',t('Browse APIs','Selaa rajapintoja'),'primary'):action('reset',t('Clear filters','Nollaa suodattimet'),'primary'))+'</div>';
  $('pager').innerHTML=!total?'':'<span>'+num(start+1)+'–'+num(Math.min(start+perPage,total))+t(' of ',' / ')+num(total)+'</span><div>'+
    ib('prev','chevron-left',t('Previous page','Edellinen sivu'),'pill',page===1?'disabled':'')+'<span>'+num(page)+' / '+num(pages)+'</span>'+ib('next','chevron-right',t('Next page','Seuraava sivu'),'pill',page===pages?'disabled':'')+'</div>';
  tray();
}
function tray(){
  $('tray').hidden=!comparison.size;
  document.body.classList.toggle('hastray',!!comparison.size);
  $('tray').innerHTML=icon('git-compare-arrows')+'<span>'+comparison.size+'/4 '+t('selected','valittu')+'</span>'+
    action('compare',t('Compare','Vertaa'),'primary',comparison.size<2?'disabled':'')+
    ib('clear-compare','x',t('Clear comparison','Tyhjennä vertailu'));
}
function theme(){
  document.documentElement.dataset.theme=light?'light':'dark';
  drawSky($('sky'),earth,light);
}
function render(){
  document.documentElement.lang=fi?'fi':'en';
  $('skip').textContent=t('Skip to results','Siirry tuloksiin');
  $('nav').setAttribute('aria-label',t('Directory','Hakemisto'));
  top();hero();sidebar();toolbar();results();
  $('foot').innerHTML='<span>API Atlas v2 · '+t('Snapshot','Lähdeversio')+' '+source.committed_at.slice(0,10)+'</span><span>'+t('Community data · Availability unverified','Yhteisön tiedot · Saatavuutta ei ole testattu')+'</span>'+action('source',t('Source & licenses','Lähde ja lisenssit'),'reset');
}
function reset(v=view){
  view=v;f=core.reset();page=1;
  $('category-search').value='';$('catfind').hidden=true;$('cats').scrollTop=0;render();
}
function refresh(){page=1;toolbar();results()}
function modal(title,content,mode){
  const el=$('modal');
  drawer=mode;
  $('toast').hidden=true;document.body.append($('toast'));
  el.className=mode;
  el.innerHTML='<div class="dialog-head"><h2 id="modal-title">'+escape(title)+'</h2>'+ib('close','x',t('Close','Sulje'))+'</div><div class="dialog-body">'+content+'</div>';
  if(!el.open)el.showModal();
  el.scrollTop=0;
}
const caution=()=>t('These fields come from the community directory. Check availability, pricing, access rules and terms with the provider.','Tiedot ovat yhteisön hakemistosta. Tarkista toimivuus, hinnat, käyttöehdot ja oikeudet palveluntarjoajalta.');
function detail(r){
  detailId=r.id;
  const facts=[[t('Authentication','Tunnistautuminen'),auth(r.auth)],...(r.kind==='api'?[['HTTPS',tri(r.https)],['CORS',tri(r.cors)]]:[[t('Transport','Yhteystapa'),r.transport.join(', ')],[t('Registries','Rekisterit'),r.registries.map(o=>o.name).join(', ')||'—']]),[t('Category','Luokka'),r.categories.map(cat).join(', ')]];
  const refs=r.lines.map(n=>link(root+'#L'+n,'L'+n)).join(', ');
  const url=r.url;
  modal(r.kind==='api'?t('API details','Rajapinnan tiedot'):t('MCP server','MCP-palvelin'),
    '<div class="card-head">'+identity(r,false)+bookmark(r)+'</div><p lang="en">'+escape(r.description)+'</p>'+
    '<dl>'+facts.map(([k,v])=>'<div><dt>'+escape(k)+'</dt><dd>'+escape(v)+'</dd></div>').join('')+'</dl>'+
    '<div class="address"><code>'+escape(url)+'</code>'+ib('copy-url','copy',t('Copy URL','Kopioi osoite'))+'</div>'+
    (url.startsWith('http:')?'<p class="warning">'+t('The provider link uses unencrypted HTTP.','Palvelun linkki käyttää salaamatonta HTTP-yhteyttä.')+'</p>':'')+
    '<p class="note">'+caution()+'</p><p class="note">'+t('Source lines','Lähderivit')+' · '+refs+'</p><div class="actions">'+
    action('pick',icon('git-compare-arrows',16)+(comparison.has(r.id)?t('Remove','Poista vertailusta'):t('Compare','Vertaa')),'pill',dataId(r)+selected(comparison.has(r.id)))+
    link(url,t('Open provider','Avaa palvelu')+icon('external-link',16),'primary')+'</div>','details');
}
function compare(){
  if(comparison.size<2){$('modal').close();return}
  const items=[...comparison].map(k=>byId.get(k));
  const fields=[[t('Type','Tyyppi'),r=>r.kind.toUpperCase()],[t('Category','Luokka'),r=>escape(r.categories.map(cat).join(', '))],
    [t('Auth','Tunnistus'),r=>escape(auth(r.auth))],['HTTPS',r=>tri(r.https)],['CORS',r=>tri(r.cors)],
    [t('Transport','Yhteystapa'),r=>escape(r.transport?.join(', ')||'—')],[t('Description','Kuvaus'),r=>escape(r.description)],
    [t('Provider','Palvelu'),r=>link(r.url,escape(core.host(r))+icon('external-link',14))]];
  modal(t('Compare listings','Vertaa kohteita'),'<div class="matrix"><table><thead><tr><th></th>'+items.map(r=>'<th>'+escape(r.name)+
    ib('pick','x',t('Remove ','Poista ')+r.name,'',dataId(r),15)+'</th>').join('')+'</tr></thead><tbody>'+
    fields.map(([field,fn])=>'<tr><th scope="row">'+field+'</th>'+items.map(r=>'<td>'+fn(r)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
    '<p class="note">'+caution()+'</p><div class="actions">'+action('copy-compare',icon('copy',16)+t('Copy Markdown','Kopioi Markdown'),'pill')+
    action('save-compare',icon('bookmark',16)+t('Save all','Tallenna kaikki'),'primary')+'</div>','comparison');
}
function sourceInfo(){
  const ch=stats.changes;
  modal(t('Source and licenses','Lähde ja lisenssit'),'<p>'+t('API Atlas is an independent, offline edition of the community directory.','API Atlas on yhteisön hakemistosta tehty itsenäinen offline-versio.')+'</p>'+
    link(root,icon('github',18)+'public-apis/public-apis · '+source.commit.slice(0,8)+icon('external-link',15),'pill')+
    '<p>'+t('Source snapshot','Lähdeversio')+' '+source.committed_at.slice(0,10)+' · MIT</p><p>'+t(
    'This edition omits '+(ch.excluded_api+ch.excluded_mcp)+' high-risk listings and merges '+ch.merged_api+' duplicate rows. Ambiguous CORS values are marked unknown.',
    'Tästä versiosta on rajattu pois '+(ch.excluded_api+ch.excluded_mcp)+' korkean riskin kohdetta ja yhdistetty '+ch.merged_api+' päällekkäistä riviä. Epäselvä CORS-tuki on merkitty tuntemattomaksi.')+'</p>'+
    '<p>'+caution()+'</p><p>'+t('Search runs locally. Bookmarks and preferences use browser storage when available. External links open only on request.','Haku toimii paikallisesti. Kirjanmerkit ja asetukset tallennetaan selaimeen, jos mahdollista. Ulkoiset linkit avautuvat vain pyynnöstä.')+'</p>'+
    '<p class="note">Map data · Natural Earth (public domain)</p>'+Object.entries(notices).map(([k,v])=>'<details><summary>'+escape(k)+'</summary><pre>'+escape(v)+'</pre></details>').join(''),'sourceinfo');
}
function exportPanel(){
  const n=filtered.length;
  const formats=[['json','file-json','JSON',t('Structured data and source lines','Rakenteinen data ja lähderivit')],['csv','file-spreadsheet','CSV',t('For spreadsheets','Taulukkolaskentaan')],['md','file-text','Markdown',t('For a README or project notes','Projektin dokumentaatioon')]];
  modal(t('Export results','Vie hakutulokset'),'<p>'+t('Includes all '+num(n)+' matching listings across all pages.','Mukaan tulevat kaikki '+num(n)+' hakutulosta kaikilta sivuilta.')+'</p>'+
    formats.map(([fmt,i,k,note])=>action('download',icon(i,23)+'<span><strong>'+k+'</strong><small>'+note+'</small></span>'+icon('download',17),'format','data-format="'+fmt+'"')).join('')+
    '<p class="note">'+t('Each file includes a copy of the upstream MIT license.','Jokainen tiedosto sisältää hakemiston MIT-lisenssin.')+'</p>','exports');
}
function download(fmt){
  const license=notices['public-apis · MIT'];
  const body=fmt==='json'?JSON.stringify({version:2,source,license,entries:filtered},null,2):fmt==='csv'?core.csv(filtered,source,license):core.markdown(filtered,source,license);
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([body],{type:({json:'application/json',csv:'text/csv',md:'text/markdown'})[fmt]+';charset=utf-8'}));
  a.href=url;a.download='api-atlas-'+view+'-'+filtered.length+'.'+fmt;
  $('modal').append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
  $('modal').close();
}
async function copyText(s){
  try{await navigator.clipboard.writeText(s);toast(t('Copied','Kopioitu'))}
  catch{
    if(!$('modal').open)return;
    $('manual')?.remove();
    const area=document.createElement('textarea');area.value=s;area.id='manual';area.readOnly=true;
    area.setAttribute('aria-label',t('Select and copy','Valitse ja kopioi'));
    $('modal').querySelector('.dialog-body').append(area);area.select();
    toast(t('Press Ctrl+C or ⌘C to copy','Kopioi painamalla Ctrl+C tai ⌘C'));
  }
}
function persistSaved(){
  const ok=save('saved',[...saved]);top();results();
  if($('modal').open&&drawer==='details')detail(byId.get(detailId));
  if(!ok)toast(t('Saved for this session only','Tallennettu vain istunnon ajaksi'));
  return ok;
}
function refocus(act,id){
  const el=($('modal').open?$('modal'):$('entries')).querySelector('[data-id="'+id+'"][data-act="'+act+'"]');
  el?.focus({preventScroll:true});
}
document.addEventListener('click',ev=>{
  if(ev.target===$('modal')){
    const box=$('modal').getBoundingClientRect();
    if(ev.clientY<box.top||ev.clientY>box.bottom||ev.clientX<box.left||ev.clientX>box.right)$('modal').close();
    return;
  }
  const b=ev.target.closest('button[data-act]');
  if(!b||b.disabled)return;
  const {act,id,key}=b.dataset;
  switch(act){
    case 'view':reset(b.dataset.view);break;
    case 'home':reset('api');window.scrollTo(0,0);break;
    case 'theme':light=!light;save('theme',light?'light':'dark');theme();top();break;
    case 'language':fi=!fi;save('lang',fi?'fi':'en');render();break;
    case 'source':sourceInfo();break;
    case 'close':$('modal').close();break;
    case 'toggle-cat':
      $('catfind').hidden=!$('catfind').hidden;
      $('category-search').value='';sidebar();if(!$('catfind').hidden)$('category-search').focus();break;
    case 'category':
      if(view==='api')f.category=key;else f.registry=key;
      sidebar();refresh();$('cats').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});break;
    case 'clear-search':f.query='';$('search').value='';$('search').focus();refresh();break;
    case 'reset':reset();break;
    case 'quick':{
      const was=core.quickActive(f);
      Object.assign(f,was?{auth:'',https:'',cors:''}:{auth:'none',https:'yes',cors:'yes'});
      refresh();$('toolbar').querySelector('.quick')?.focus({preventScroll:true});break;
    }
    case 'grid':case 'list':list=act==='list';save('layout',act);toolbar();results();break;
    case 'detail':detail(byId.get(id));break;
    case 'save':if(saved.has(id))saved.delete(id);else saved.add(id);persistSaved();refocus(act,id);break;
    case 'pick':
      if(comparison.has(id))comparison.delete(id);
      else if(comparison.size===4){toast(t('Compare up to 4 listings','Voit verrata enintään neljää kohdetta'));break}
      else comparison.add(id);
      results();
      if($('modal').open){if(drawer==='comparison')compare();else detail(byId.get(detailId))}
      refocus(act,id);break;
    case 'clear-compare':comparison.clear();results();break;
    case 'compare':compare();break;
    case 'save-compare':comparison.forEach(k=>saved.add(k));if(persistSaved())toast(t('Saved to this browser','Tallennettu selaimeen'));break;
    case 'copy-compare':copyText(core.markdown([...comparison].map(k=>byId.get(k)),source,notices['public-apis · MIT']));break;
    case 'copy-url':copyText(byId.get(detailId).url);break;
    case 'export':if(filtered.length)exportPanel();break;
    case 'download':download(b.dataset.format);break;
    case 'prev':case 'next':page+=act==='prev'?-1:1;results();$('results').scrollIntoView();$('results').focus({preventScroll:true});break;
  }
});
$('modal').addEventListener('close',()=>{drawer='';$('toast').hidden=true;document.body.append($('toast'))});
$('toolbar').addEventListener('change',ev=>{
  const k=ev.target.dataset.filter;
  if(!k)return;
  f[k]=ev.target.value;
  sidebar();refresh();$('toolbar').querySelector('[data-filter="'+k+'"]')?.focus({preventScroll:true});
});
$('search').addEventListener('input',ev=>{f.query=ev.target.value;refresh()});
$('category-search').addEventListener('input',sidebar);
document.addEventListener('keydown',ev=>{
  if($('modal').open||ev.metaKey||ev.ctrlKey||ev.altKey)return;
  if(ev.key==='/'&&!ev.target.matches('input,textarea,select')){ev.preventDefault();$('search').focus();$('search').select()}
  if(ev.key==='Escape'&&ev.target===$('search')){ev.preventDefault();f.query='';$('search').value='';refresh()}
});
$('logo').innerHTML=icon('orbit',32);$('magnifier').innerHTML=icon('search',22);
theme();render();
})();
