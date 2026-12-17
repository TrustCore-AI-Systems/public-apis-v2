"""Offline regression checks for the pinned directory, Python API, CLI and build."""
import csv
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import unittest

import atlas
from tools import import_catalog, build

ROOT = Path(__file__).resolve().parents[1]
def api_named(name):
    return [r for r in atlas.ENTRIES if r['kind']=='api' and r['name']==name]

class SnapshotTests(unittest.TestCase):
    def test_accounting(self):
        stats=atlas.CATALOG['stats']
        self.assertEqual(stats['entries'], {'api':2697,'mcp':97})
        self.assertEqual(stats['categories'],51)
        excluded=set(build.load('data/scope.json')['omit_lines'])
        lines=[n for row in atlas.ENTRIES for n in row['lines']]
        self.assertEqual(len(lines),len(set(lines)))
        self.assertEqual(len(excluded),31)
        self.assertFalse(set(lines)&excluded)
        self.assertEqual(len(lines)+len(excluded),sum(stats['source_rows'].values()))
        self.assertEqual(len(atlas.BY_ID),2794)
    def test_sources(self):
        self.assertEqual(atlas.SOURCE['readme_blob'],build.load('data/scope.json')['readme_blob'])
        self.assertEqual(atlas.SOURCE['license_blob'],import_catalog.git_blob((ROOT/'third_party/PUBLIC-APIS-LICENSE.txt').read_bytes()))
    def test_merge_and_collisions(self):
        meteo,=api_named('Open-Meteo')
        self.assertEqual(meteo['categories'],['Environment','Weather'])
        self.assertEqual(meteo['lines'],[1325,3306])
        self.assertEqual(api_named('TasteDive')[0]['cors'],'unknown')
        self.assertEqual(len({r['id'] for r in api_named('Cat Facts')}),2)
    def test_normalize(self):
        self.assertEqual(import_catalog.clean_url('https://Example.org/info?utm_source=a&active=1#data'),'https://example.org/info?active=1#data')
        for bad in ['javascript:void(0)','https://example.com/a b','file:///tmp/test','https://name:password@example.org/x','https://example.org/a<b>','//example.org']:
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                import_catalog.clean_url(bad)
    def test_incomplete_source_rejected(self):
        with self.assertRaises(ValueError):
            import_catalog.parse('# Directory\n',set())
    def test_digest_required(self):
        with self.assertRaisesRegex(ValueError,'Source or license differs'):
            import_catalog.build(ROOT/'web/index.html',ROOT/'third_party/PUBLIC-APIS-LICENSE.txt')
    def test_html_and_github(self):
        build.build(check=True)
        doc=build.read('dist/index.html')
        self.assertIn("connect-src 'none'",doc)
        self.assertNotRegex(doc,r'<(?:link|script|img)[^>]+(?:src|href)="https?://')
        self.assertNotRegex(doc,r'%%[A-Z]+%%')
        self.assertEqual(doc.count('</script>'),2)
        bundle=json.loads(re.search(r'<script id="bundle" type="application/json">(.*?)</script>',doc,re.S)[1])
        self.assertEqual(bundle['catalog'],atlas.CATALOG)
        self.assertIn('Copyright (c) 2022 public-apis',bundle['notices']['public-apis · MIT'])
        self.assertEqual(len(list((ROOT/'directory').glob('*.md'))),53)
        for dest in re.findall(r'\]\(([^)]+\.md)\)',build.read('directory/README.md')):
            if dest.startswith("https://"):
                self.assertIn("github.com/public-apis/public-apis/blob/"+atlas.SOURCE["commit"]+"/",dest)
            else:
                self.assertTrue((ROOT/'directory'/dest).is_file(),dest)
    def test_embedded_data_boundary(self):
        payload={'example':'</script><script>unexpected()</script>'}
        s=build.bundle_html(payload,{}, {})
        self.assertEqual(s.count('</script>'),2)
        self.assertNotIn('<script>unexpected()',s)

class SearchTests(unittest.TestCase):
    def test_browser_preset(self):
        results=atlas.search(auth='none',https='yes',cors='yes')
        self.assertEqual(results['total'],770)
        self.assertTrue(all(r['kind']=='api' and r['auth']=='none' and r['https']==r['cors']=='yes' for r in results['items']))
    def test_two_languages(self):
        fi=atlas.search(query='SÄÄ',limit=100)
        self.assertEqual(fi['total'],51)
        self.assertEqual(fi['items'],atlas.search(category='Sää',limit=100)['items'])
        self.assertTrue(all('Weather' in r['categories'] for r in fi['items']))
        self.assertEqual(atlas.search('pokeapi')['items'][0]['name'],'Pokéapi')
    def test_all_terms(self):
        hits=atlas.search('meteo forecast',kind='api')
        self.assertGreater(hits['total'],0)
        self.assertTrue(all('meteo' in atlas.key(r) and 'forecast' in atlas.key(r) for r in hits['items']))
        self.assertEqual(atlas.search('xyz-no-such-local-entry-214')['total'],0)
    def test_pagination(self):
        data=atlas.search(kind='mcp',limit=100)
        self.assertEqual(data['total'],97)
        self.assertEqual(data['items'][20:30],atlas.search(kind='mcp',offset=20,limit=10)['items'])
        self.assertEqual(atlas.search(kind='mcp',offset=97)['items'],[])
    def test_transport(self):
        self.assertEqual(atlas.search(transport='stdio')['total'],35)
        self.assertEqual(atlas.search('GitHub',kind='mcp',transport='HTTP')['items'][0]['name'],'GitHub')
    def test_invalid_args(self):
        for bad in [{'query':'a'*301},{'kind':'other'},{'kind':'api','transport':'stdio'},{'kind':'mcp','https':'no'},{'offset':-1},{'limit':101},{'limit':0},{'limit':True},{'auth':'maybe'},{'cors':'maybe'}]:
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                atlas.search(**bad)
    def test_cli_json(self):
        cmd=[sys.executable,str(ROOT/'atlas.py'),'Open-Meteo','--limit','1','--json']
        obj=json.loads(subprocess.check_output(cmd,cwd=ROOT/'tests'))
        self.assertEqual(obj['items'],api_named('Open-Meteo'))
        get=subprocess.check_output([sys.executable,str(ROOT/'atlas.py'),'--id',obj['items'][0]['id'],'--json'])
        self.assertEqual(json.loads(get)['items'],obj['items'])
    @unittest.skipUnless(shutil.which('node'),'Requires Node.js for the cross-language CSV check')
    def test_csv_roundtrip(self):
        js="""const c=require('./web/catalog.js'),d=require('./data/catalog.json');
const license=require('node:fs').readFileSync('third_party/PUBLIC-APIS-LICENSE.txt','utf8');
process.stdout.write(c.csv(d.entries,d.source,license))"""
        contents=subprocess.check_output(['node','-e',js],cwd=ROOT).decode('utf-8-sig')
        decoded=list(csv.DictReader(io.StringIO(contents,newline='')))
        self.assertEqual(len(decoded),len(atlas.ENTRIES))
        self.assertIn('MIT License',decoded[0]['source_license'])
        for r,original in zip(decoded,atlas.ENTRIES):
            self.assertEqual(r['id'],original['id'])
            self.assertEqual(r['url'],original['url'])
            self.assertEqual(r['source_commit'],atlas.SOURCE['commit'])
            self.assertNotIn(None,r)
