"""Build the portable HTML and the GitHub Markdown directory reproducibly, without network I/O."""
import argparse
import base64
import collections
import html
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

if __package__:
    from .import_catalog import clean_url, git_blob
else:
    from import_catalog import clean_url, git_blob

ROOT=Path(__file__).resolve().parents[1]
def read(path):
    return (ROOT/path).read_text(encoding="utf-8")
def load(path):
    return json.loads(read(path))
def binary(path):
    return base64.b64encode((ROOT/path).read_bytes()).decode('ascii')

def validate(data,categories,icons):
    if data["source"]!=load("data/source.json") or data["version"]!=2:
        raise ValueError("Check the source pin")
    src=data['source']
    if (src['repository']!='public-apis/public-apis' or not re.fullmatch('[a-f0-9]{40}',src['commit'])
        or src['license_blob']!=git_blob((ROOT/'third_party/PUBLIC-APIS-LICENSE.txt').read_bytes())):
        raise ValueError("Invalid source or license")
    ids=set()
    counts=collections.Counter()
    known=set()
    for r in data["entries"]:
        kind=r["kind"]
        if kind not in ('api','mcp') or not re.fullmatch(kind+'-[a-f0-9]{16}',r['id']) or r['id'] in ids:
            raise ValueError("Unexpected or duplicate entry ID")
        ids.add(r['id'])
        counts[kind]+=1
        if not (r['lines'] and all(type(n) is int and n>0 for n in r['lines'])):
            raise ValueError('Missing source line')
        for url in [r['url'],*(o['url'] for o in r.get('registries',[]))]:
            if url!=clean_url(url): raise ValueError('Check URL normalization')
        if kind=='api':
            known.update(r['categories'])
            if r['cors'] not in ('no','yes','unknown') or r['https'] not in ('no','yes','unknown'):
                raise ValueError('Invalid API flags')
        elif not r['transport'] or not set(r['transport'])<={'stdio','HTTP'}:
            raise ValueError('Check transport')
    if set(categories)!=known or dict(counts)!=data['stats']['entries']:
        raise ValueError('Check categories or listing counts')
    for key,_ in categories.values():
        if key not in icons: raise ValueError("Unknown category icon")
    for fragment in icons.values():
        tree=ET.fromstring('<svg>'+fragment+'</svg>')
        for elem in tree.iter():
            if elem.tag not in ('svg','g','path','circle','ellipse','rect','line','polyline','polygon'):
                raise ValueError("Unexpected icon element")
            if any(k.lower().startswith('on') or 'href' in k.lower() or 'url(' in v or k=='style' for k,v in elem.attrib.items()):
                raise ValueError("Unexpected icon attribute")

def bundle_html(catalog,categories,icons):
    notices={k:read('third_party/'+p) for k,p in [
        ('public-apis · MIT','PUBLIC-APIS-LICENSE.txt'),('Lucide · ISC / MIT','LUCIDE-LICENSE.txt'),('DM Sans · OFL 1.1','DM-Sans-OFL.txt')]}
    bundle=dict(catalog=catalog,categories=categories,icons=icons,earth=load("web/earth.json"),notices=notices)
    # Data embedded in a script data block cannot break the closing tag boundary.
    data=json.dumps(bundle,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')
    pieces={'REGULAR':binary('web/fonts/DMSans_400Regular.ttf'),'BOLD':binary('web/fonts/DMSans_700Bold.ttf'),
            'CORE':read('web/catalog.js'),'SKY':read('web/sky.js'),'APP':read('web/app.js'),'CSS':read('web/style.css'),'BUNDLE':data}
    return re.sub(r'%%([A-Z]+)%%',lambda m:pieces[m[1]],read("web/index.html"))

def md(s):
    return re.sub(r'([\\|*_\[\]\x60])',r'\\\1',html.escape(str(s),quote=False)).replace('\n',' ')
def github_files(data,categories):
    src=data['source']
    url=f"https://github.com/{src['repository']}/blob/{src['commit']}/README.md"
    home=['# API Atlas v2 · Directory','','[About the project](../README.md) · [MCP servers](mcp-servers.md) · [JSON catalog](../data/catalog.json)','',
          'Browse by category. A listing can appear in more than one category. HTTPS and CORS are reported by contributors. Verify the provider, usage terms and access requirements before integration.','',
          '| Category | Listings |','| --- | ---: |']
    tail=['',f"Adapted from [public-apis at {src['commit'][:8]}]({url}) · [MIT license](../third_party/PUBLIC-APIS-LICENSE.txt) · Copyright (c) 2022 public-apis.",'']
    files={}
    for category in [*sorted(categories),'MCP servers']:
        subset=sorted((r for r in data['entries'] if category in r['categories']),key=lambda r:(r['name'].lower(),r['url']))
        mcp=category=='MCP servers'
        path=re.sub('[^a-z0-9]+','-',category.lower()).strip('-')+'.md'
        if not mcp:home.append(f'| [{md(category)}]({path}) | {len(subset)} |')
        lines=[f'# {md(category)}','','[All categories](README.md) · [Project](../README.md)','',
               'These links open third-party pages. Fields reflect the community snapshot and may be outdated.','',
               '| Server | Description | Auth | Transport | Source |' if mcp else '| API | Description | Auth | HTTPS | CORS | Source |',
               '| --- | --- | --- | --- | --- |' if mcp else '| --- | --- | --- | --- | --- | --- |']
        for r in subset:
            ref=', '.join(f'[L{n}]({url}#L{n})' for n in r['lines'])
            dest=r['url'].replace('|','%7C').replace('(','%28').replace(')','%29')
            fields=[f"[{md(r['name'])}]({dest})",md(r['description']),md(r['auth'])]
            fields+= [', '.join(r['transport'])] if mcp else [r['https'],r['cors']]
            lines.append('| '+' | '.join(fields+[ref])+' |')
        if path in files:raise ValueError('Conflicting output path')
        files[path]='\n'.join(lines+tail)
    files['README.md']='\n'.join(home+tail)
    return {'directory/'+k:v for k,v in files.items()}

def build(check=False):
    data=load("data/catalog.json")
    cats=load('web/categories.json')
    icons=load('web/icons.json')
    validate(data,cats,icons)
    outputs={'dist/index.html':bundle_html(data,cats,icons),**github_files(data,cats)}
    stale=[str(x.relative_to(ROOT)) for x in (ROOT/'directory').glob('*.md') if str(x.relative_to(ROOT)) not in outputs]
    if stale:raise ValueError('Review obsolete directory files '+str(stale))
    for filename,content in outputs.items():
        path=ROOT/filename
        if check:
            if not path.exists() or path.read_bytes()!=content.encode('utf8'):raise ValueError('Rebuild '+filename)
        else:
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(content.encode('utf8'))
    print(('Checked' if check else 'Built'),len(outputs),'files for',len(data['entries']),'listings.')
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    build(parser.parse_args().check)
