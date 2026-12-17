'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../web/catalog.js');
const cats=require('../web/categories.json');
const {source,entries}=require('../data/catalog.json');
const index=core.prepare(entries,cats);
const find=(f={})=>core.matches(entries,index,{...core.reset(),...f});
test('all IDs are unique',()=>assert.equal(index.size,2794));
test('featured listings',()=>assert.deepEqual(find({type:'api'}).slice(0,3).map(r=>r.name),['Open-Meteo','GitHub','NASA']));
test('Unicode search respects Finnish and accent-free queries',()=>{
  const results=find({query:'SÄÄ'});
  assert.equal(results.length,51);
  assert.ok(results.every(r=>r.categories.includes('Weather')));
  assert.equal(find({query:'pokeapi'})[0].name,'Pokéapi');
});
test('source order and reverse sort',()=>{
  const a=find({sort:'az'}),b=find({sort:'za'}),c=find({sort:'source'});
  assert.equal(a[0].id,b.at(-1).id);
  assert.ok(c.every((r,i)=>!i||c[i-1].lines[0]<r.lines[0]));
});
test('strict browser filters leave unknown values out',()=>{
  const f={auth:'none',https:'yes',cors:'yes'};
  assert.ok(core.quickActive(f));
  assert.equal(find(f).length,770);
  assert.equal(find({...f,query:'weather'}).length,15);
  assert.ok(find({category:'Weather',cors:'unknown'}).every(r=>r.cors==='unknown'));
});
test('MCP filters intersect',()=>{
  const m=find({transport:'stdio',registry:'Glama'});
  assert.equal(m.length,28);
  assert.ok(m.every(r=>r.kind==='mcp'&&r.transport.includes('stdio')&&r.registries.some(g=>g.name==='Glama')));
  assert.equal(find({type:'mcp',cors:'unknown'}).length,0);
});
test('all terms required, no hits supported',()=>{
  assert.equal(find({query:'abc-no-results-8421'}).length,0);
  assert.ok(find({query:'meteo forecast'}).some(r=>r.name==='Open-Meteo'));
  assert.equal(find({query:'   '}).length,entries.length);
});
test('CSV escapes quotes, formulas, and leading whitespace',()=>{
  const r={...entries[0],name:'=1+1',description:'  @a "b"'};
  const text=core.csv([r],source,'MIT');
  assert.ok(text.includes("'=1+1"));
  assert.ok(text.includes("'  @a "+'""b""'));
  assert.ok(text.startsWith('\uFEFF"id"'));
  assert.ok(text.includes(source.commit));
});
test('Markdown contains provenance, license and escaped text',()=>{
  const r={...entries[0],name:'[example]',description:'<test>'};
  const s=core.markdown([r],source,'MIT License');
  assert.ok(s.includes('\\[example\\]')&&s.includes('\\<test\\>'));
  assert.ok(s.includes(source.commit)&&s.includes('MIT License'));
});
