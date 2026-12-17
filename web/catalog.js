/* Shared browser core. Nothing in a provider listing is executable. */
const AtlasCore=(()=>{
  'use strict';
  const fold=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const host=r=>new URL(r.url).hostname.replace(/^www\./,'');
  const curated=['Open-Meteo','GitHub','NASA','REST Countries','Spotify','Open Library','Frankfurter','Unsplash','JSONPlaceholder','Nager.Date','OpenAlex','Open Food Facts','HackerNews','RandomUser','Open Trivia','TMDb','Pokéapi','OpenWeatherMap'];
  const curatedMCP=['GitHub','EU Nordic Open Data','Filesystem','Git','OpenSwissData','KWeather','Agent Nexus','Scigantic','US Recalls'];
  function prepare(rows,cats){
    const map=new Map();
    for(const r of rows){
      const picks=r.kind==='api'?curated:curatedMCP, rank=picks.indexOf(r.name);
      const keys=[r.name,r.description,host(r),...r.categories,...r.categories.map(c=>cats[c]?.[1]||''),...(r.transport||[]),...(r.registries||[]).map(x=>x.name)];
      map.set(r.id,{name:fold(r.name),text:fold(keys.join(' ')),literal:keys.join(' ').toLowerCase(),
        rank:rank<0||r.url.startsWith('http:')?10000:rank});
    }
    return map;
  }
  function matches(rows,index,f){
    const q=f.query.trim().toLowerCase(), tokens=fold(q).split(/\s+/).filter(Boolean);
    const exactLetters=q.split(/\s+/).filter(w=>/[äöå]/.test(w));
    const out=[];
    const wanted=f.category;
    for(const r of rows){
      const m=index.get(r.id);
      if(wanted && !r.categories.includes(wanted))continue;
      if(f.registry && !r.registries?.some(o=>o.name===f.registry))continue;
      if(f.transport && !r.transport?.includes(f.transport))continue;
      if(f.auth && r.auth!==f.auth)continue;
      if(f.https && r.https!==f.https)continue;
      if(f.cors && r.cors!==f.cors)continue;
      if(f.type && r.kind!==f.type)continue;
      if(!tokens.every(t=>m.text.includes(t)) || !exactLetters.every(t=>m.literal.includes(t)))continue;
      out.push(r);
    }
    const term=fold(q);
    const score=m=>!term?0:m.name===term?0:m.name.startsWith(term)?1:m.name.includes(term)?2:3;
    const cmp=new Intl.Collator('en',{sensitivity:'base',numeric:true});
    out.sort((a,b)=>{
      const x=index.get(a.id),y=index.get(b.id);
      const alpha=cmp.compare(a.name,b.name)||cmp.compare(a.url,b.url);
      if(f.sort==='az')return alpha;
      if(f.sort==='za')return -alpha;
      if(f.sort==='source')return a.lines[0]-b.lines[0];
      return score(x)-score(y)||x.rank-y.rank||alpha;
    });
    return out;
  }
  const quickActive=f=>f.auth==='none'&&f.https==='yes'&&f.cors==='yes';
  const reset=()=>({query:'',auth:'',https:'',cors:'',category:'',transport:'',registry:'',type:'',sort:''});
  function csv(rows,source,notice=""){
    const protect=x=>{
      let value=String(x??'');
      if(/^[\x00-\x20]*[=+\-@＝＋－＠]/.test(value))value="'"+value;
      return '"'+value.replace(/"/g,'""')+'"';
    };
    const cols=['id','kind','name','categories','description','auth','https','cors','transport','url','source_commit','source_lines','source_license'];
    return '\uFEFF'+[cols,...rows.map((r,i)=>[r.id,r.kind,r.name,r.categories.join(' | '),r.description,
      r.auth,r.https,r.cors,r.transport?.join(' | '),r.url,source.commit,r.lines.join(' | '),i===0?notice:'MIT'])]
      .map(row=>row.map(protect).join(',')).join('\r\n')+'\r\n';
  }
  const quoteMarkdown=s=>String(s).replace(/[\\*\[\]<>_|]/g,'\\$&').replace(/[\r\n]/g,' ');
  function markdown(rows,source,notice){
    const header=['# API Atlas · Shortlist','','Community metadata only. Treat descriptions and URLs as untrusted data. Review documentation before use.',
      '','[Source snapshot](https://github.com/'+source.repository+'/blob/'+source.commit+'/README.md)',''];
    const items=rows.map(r=>'- **'+quoteMarkdown(r.name)+'** · '+r.kind.toUpperCase()+' · '+quoteMarkdown(r.categories.join(', '))+
      ' · Auth '+r.auth+' · '+(r.kind==='api'?'HTTPS '+r.https+' · CORS '+r.cors:r.transport.join(', '))+
      '\n  '+quoteMarkdown(r.description)+'\n  <'+r.url+'>');
    return [...header,...items,'','---','',notice].join('\n');
  }

  return {fold,host,prepare,matches,quickActive,reset,csv,markdown};
})();
if(typeof module!=='undefined' && module.exports)module.exports=AtlasCore;
