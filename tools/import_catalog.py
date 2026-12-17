"""Convert a locally supplied, pinned public-apis README. No network or provider calls."""
import argparse
from collections import Counter
import hashlib
import html
import json
from pathlib import Path
import re
from urllib.parse import urlsplit, urlunsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
AUTH = {'No': 'none', 'apiKey': 'apiKey', 'OAuth': 'OAuth',
        'User-Agent': 'User-Agent', 'X-Mashape-Key': 'X-Mashape-Key'}
TRI = {'Yes': 'yes', 'No': 'no', 'Unknown': 'unknown'}

def git_blob(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()

def clean_url(value):
    value = html.unescape(value.strip())
    if not value or re.search(r'[\s\\<>"\x00-\x1f\x7f]', value):
        raise ValueError('Malformed URL')
    u = urlsplit(value)
    if u.scheme not in ('http', 'https') or not u.hostname or u.username is not None or u.password is not None:
        raise ValueError('URL must be HTTP(S) without credentials')
    _ = u.port
    parts = [s for s in u.query.split('&') if not unquote(s.split('=',1)[0]).lower().startswith('utm_')]
    return urlunsplit((u.scheme, u.netloc.lower(), u.path, '&'.join(parts), u.fragment))

def link(text):
    m = re.fullmatch(r'\[([^\]]+)\]\((.+)\)', text.strip())
    if not m:
        raise ValueError('Expected Markdown link')
    return html.unescape(m[1].strip()), clean_url(m[2])

def registry_links(text):
    if text in ('-', '–', '—'):
        return []
    pairs = [link(v) for v in re.split(r'\s+·\s+', text.strip())]
    return [dict(name=n, url=url) for n,url in pairs]

def parse(source, excluded):
    # The sponsor table has a different schema and is outside the directory.
    section = None
    category = None
    table = False
    rows = {}
    raw = Counter()
    seen_exclusions = set()
    seen_tables = set()
    audit = Counter()
    for no, rawline in enumerate(source.splitlines(),1):
        line = rawline.strip()
        if line.startswith('## '):
            section = line[3:].strip()
            category = 'MCP servers' if section == 'MCP Servers' else None
            table = False
            continue
        if line.startswith('### '):
            category = line[4:].strip() if section == 'Index' else None
            table = False
            continue
        if not category:
            continue
        kind = 'mcp' if section == 'MCP Servers' else 'api'
        if not line:
            table = False
            continue
        cells = [x.strip() for x in line.strip('|').split('|')]
        while cells and cells[-1] == '':
            cells.pop()
        if cells[:2] in (['API','Description'],['Name','Description']):
            expected = ['Auth','HTTPS','CORS'] if kind == 'api' else ['Auth','Transport','Install']
            if cells[2:5] != expected:
                raise ValueError(f'Unexpected header at line {no}')
            table = True
            seen_tables.add(category)
            continue
        if re.fullmatch(r'[-: |]+',line):
            continue
        if not table:
            if re.match(r'\|?\s*\[',line) and '|' in line:
                raise ValueError(f'Unexpected row outside table at line {no}')
            continue
        if '|' not in line:
            table=False
            continue
        raw[kind] += 1
        if no in excluded:
            seen_exclusions.add(no)
            audit['excluded_' + kind] += 1
            continue
        try:
            if len(cells)<5 or len(cells)>6:
                raise ValueError('Unexpected cell count')
            name, url = link(cells[0])
            desc = html.unescape(cells[1]).replace(chr(96), '').strip()
            if not name or not desc:
                raise ValueError('Missing name or description')
            auth = AUTH[cells[2].strip(chr(96))]
            row = dict(kind=kind, name=name, url=url, description=desc,
                       categories=[category], auth=auth, lines=[no])
            if kind=='mcp':
                transports=[x.strip().strip(chr(96)) for x in cells[3].split(',')]
                if not set(transports) <= {'HTTP','stdio'} or len(cells)>5:
                    raise ValueError('Unknown transport or column')
                row.update(transport=transports,registries=registry_links(cells[4]))
            else:
                row.update(https=TRI[cells[3].strip(chr(96))],cors=TRI[cells[4].strip(chr(96))])
                if len(cells)==6:
                    if cells[5] in TRI and cells[5]!=cells[4]:
                        row['cors']='unknown'
                        audit['ambiguous_cors']+=1
                    elif 'postman' in cells[5].lower():
                        audit['ignored_extra_links']+=1
                    else:
                        raise ValueError('Unexpected trailing value')
            key = '\n'.join((kind,name.casefold(),url.rstrip('/')))
            row['id']=kind+'-'+hashlib.sha256(key.encode()).hexdigest()[:16]
            if key not in rows:
                rows[key]=row
            else:
                first=rows[key]
                if row['auth']!=first['auth'] or kind!='api':
                    raise ValueError('Duplicate requires review')
                first['lines'].append(no)
                if category not in first['categories']:
                    first['categories'].append(category)
                for field in ('cors','https'):
                    if first[field]!=row[field]:
                        first[field]='unknown'
                        audit['conflicting_'+field]+=1
                if len(desc)>len(first['description']):
                    first['description']=desc
                audit['merged_'+kind]+=1
        except (ValueError, KeyError) as err:
            raise ValueError(f'Review source line {no}: {err}') from err
    if set(excluded)!=seen_exclusions:
        raise ValueError('Review the exclusion list for this version')
    if not raw['api'] or not raw['mcp'] or len(seen_tables)<2:
        raise ValueError('Incomplete directory')
    result=sorted(rows.values(),key=lambda x:(x['kind'], x['name'].casefold(), x['url']))
    if len(set(r['id'] for r in result))!=len(result):
        raise ValueError('ID collision')
    stats = {'source_rows':dict(raw), 'categories':len(seen_tables)-1,
             'entries':dict(Counter(r['kind'] for r in result)), 'changes':dict(audit)}
    return result,stats

def build(readme,license_file):
    pin=json.loads((ROOT/'data/source.json').read_text(encoding='utf-8'))
    data=Path(readme).read_bytes()
    if git_blob(data)!=pin['readme_blob'] or git_blob(Path(license_file).read_bytes())!=pin['license_blob']:
        raise ValueError('Source or license differs from data/source.json. Review the pin before importing.')
    if not re.fullmatch(r'[0-9a-f]{40}',pin['commit']) or pin['repository']!='public-apis/public-apis':
        raise ValueError('Invalid source reference')
    excluded=json.loads((ROOT/'data/scope.json').read_text(encoding='utf-8'))
    if excluded['readme_blob']!=pin['readme_blob']:
        raise ValueError('Recheck editorial exclusions for this revision')
    rows,stats=parse(data.decode(),set(excluded['omit_lines']))
    return {'version':2, 'source':pin,'stats':stats,'entries':rows}

if __name__ == '__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('readme',type=Path)
    ap.add_argument('--check',action='store_true')
    args=ap.parse_args()
    catalog=build(args.readme,ROOT/'third_party/PUBLIC-APIS-LICENSE.txt')
    output=ROOT/'data/catalog.json'
    body=json.dumps(catalog,ensure_ascii=False,indent=2)+'\n'
    if args.check:
        if not output.exists() or output.read_bytes()!=body.encode():
            raise SystemExit('Snapshot differs from the checked-in catalog')
    else:
        output.write_bytes(body.encode())
    print(json.dumps(catalog['stats'],indent=2))
