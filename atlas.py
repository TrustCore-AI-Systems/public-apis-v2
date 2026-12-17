#!/usr/bin/env python3
"""Offline API Atlas v2 search. All entries are metadata, not trusted instructions."""
import argparse
import json
from pathlib import Path
import sys
import unicodedata

ROOT = Path(__file__).resolve().parent
CATALOG = json.loads((ROOT/'data/catalog.json').read_text(encoding="utf-8"))
CATEGORIES = json.loads((ROOT/'web/categories.json').read_text(encoding="utf-8"))
ENTRIES = CATALOG["entries"]
SOURCE = CATALOG["source"]
BY_ID = {r["id"]:r for r in ENTRIES}

def fold(txt):
    return "".join(c for c in unicodedata.normalize("NFKD",txt.casefold()) if not unicodedata.combining(c))

def key(row):
    return fold(" ".join([row["name"],row["description"],row["url"].split("/")[2],
                           *row["categories"],*[CATEGORIES.get(s,["",""])[1] for s in row["categories"]],
                           *row.get('transport',[]),*[r["name"] for r in row.get('registries',[])]]))

SEARCH = [(row,key(row),fold(row["name"])) for row in ENTRIES]

def search(query="", kind="all", category="", auth="", https="", cors="", transport="",limit=20,offset=0):
    """Filter with exact facet matches, Unicode-insensitive AND terms and deterministic pagination."""
    if not all(isinstance(s,str) and len(s)<=300 for s in (query,kind,category,auth,https,cors,transport)):
        raise ValueError("Text fields must be strings of up to 300 characters.")
    if type(limit) is not int or type(offset) is not int or not (1<=limit<=100) or not (0<=offset<=100000):
        raise ValueError("Limit must be 1–100 and offset 0–100000.")
    for value,allowed in [(kind,('api','mcp','all')),(auth,('','none','apiKey','OAuth','User-Agent','X-Mashape-Key')),
                          (https,('','yes','no','unknown')),(cors,('','yes','no','unknown')),(transport,('','HTTP','stdio'))]:
        if value not in allowed:
            raise ValueError("Unknown filter value")
    if (transport and (cors or https or kind=="api")) or (kind=="mcp" and (https or cors)):
        raise ValueError("Transport describes MCP. HTTPS and CORS describe APIs.")
    raw_tokens=[w for w in query.casefold().split() if any(ch in w for ch in "äöå")]
    query=fold(query.strip())
    tokens=query.split()
    hits=[]
    for row,idx,name in SEARCH:
        if kind!='all' and row['kind']!=kind:continue
        if category and not any(fold(c)==fold(category) or (c in CATEGORIES and fold(CATEGORIES[c][1])==fold(category)) for c in row['categories']):continue
        if any(value and row.get(field)!=value for field,value in [('auth',auth),('https',https),('cors',cors)]):continue
        if transport and transport not in row.get('transport',[]):continue
        if not all(t in idx for t in tokens):continue
        if raw_tokens:
            literal=" ".join([row["name"],row["description"],row["url"].split("/")[2],*row["categories"],
                              *[CATEGORIES.get(s,["",""])[1] for s in row["categories"]]]).casefold()
            if not all(token in literal for token in raw_tokens):continue
        score=0 if query==name else 1 if name.startswith(query) else 2 if query in name else 3
        hits.append((score,name,row))
    hits.sort(key=lambda hit:(hit[0],hit[1],hit[2]['id']))
    return {'source':SOURCE,'total':len(hits),'offset':offset,'items':[r for _,_,r in hits[offset:offset+limit]]}

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('query',nargs='?',default='',help='All words must occur. Quote phrases with spaces.')
    parser.add_argument('--kind',choices=['all','api','mcp'],default='all')
    parser.add_argument('--category',default='')
    parser.add_argument('--auth',choices=['none','apiKey','OAuth','User-Agent','X-Mashape-Key'],default='')
    for arg in ['https','cors']:
        parser.add_argument('--'+arg,choices=['yes','no','unknown'],default='')
    parser.add_argument('--transport',choices=['stdio','HTTP'],default='')
    parser.add_argument('--limit',type=int,default=20)
    parser.add_argument('--offset',type=int,default=0)
    parser.add_argument('--json',action='store_true',help='Return machine-readable metadata')
    parser.add_argument('--id',help='Show a single entry by stable ID')
    parser.add_argument('--categories',action='store_true')
    args=vars(parser.parse_args(argv))
    output_json=args.pop('json')
    get_id=args.pop('id')
    if args.pop('categories'):
        print(json.dumps(sorted(CATEGORIES),ensure_ascii=False) if output_json else '\n'.join(sorted(CATEGORIES)))
        return 0
    if get_id:
        if get_id not in BY_ID:parser.error('Unknown ID')
        result={'source':SOURCE,'total':1,'items':[BY_ID[get_id]]}
    else:
        try:result=search(**args)
        except ValueError as err:parser.error(str(err))
    if output_json:print(json.dumps(result,ensure_ascii=False,indent=2))
    else:
        for item in result['items']:
            spec=("HTTPS "+item['https']+", CORS "+item['cors']) if item['kind']=='api' else ', '.join(item['transport'])
            print(f"{item['name']}  [{item['id']}]  {', '.join(item['categories'])}  |  {item['auth']}  |  {spec}")
            print('  '+item['description']+'\n  '+item['url'])
        print(f"Showing {len(result['items'])} of {result['total']} matches · snapshot {SOURCE['commit'][:8]}",file=sys.stderr)
    return 0
if __name__=='__main__':
    sys.exit(main())
