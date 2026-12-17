"""Integration checks with the optional official Python client and an actual stdio subprocess."""
import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

@unittest.skipUnless(importlib.util.find_spec("mcp"),"Install requirements-mcp.txt to exercise the stdio interface")
class MCPTests(unittest.IsolatedAsyncioTestCase):
    async def test_stdio_session(self):
        from mcp import ClientSession,StdioServerParameters
        from mcp.client.stdio import stdio_client
        cfg=StdioServerParameters(command=sys.executable,args=[str(ROOT/"atlas_mcp.py")])
        async with stdio_client(cfg) as (read,write):
            async with ClientSession(read,write) as session:
                welcome=await session.initialize()
                self.assertEqual(welcome.serverInfo.name,'API Atlas')
                tools=(await session.list_tools()).tools
                self.assertEqual(sorted(t.name for t in tools),["get_listing","search_catalog"])
                for tool in tools:
                    self.assertTrue(tool.annotations.readOnlyHint)
                    self.assertFalse(tool.annotations.openWorldHint)
                response=await session.call_tool('search_catalog',{'query':'Open-Meteo','limit':1,'kind':'api'})
                self.assertFalse(response.isError)
                payload=response.structuredContent
                self.assertEqual(payload['items'][0]['name'],'Open-Meteo')
                self.assertEqual(len(payload['items']),1)
                listing=await session.call_tool('get_listing',{'listing_id':payload['items'][0]['id']})
                self.assertFalse(listing.isError)
                self.assertEqual(listing.structuredContent['item'],payload['items'][0])
                self.assertEqual(listing.structuredContent['source'],payload['source'])
                bad=await session.call_tool('search_catalog',{'query':'weather','limit':21})
                self.assertTrue(bad.isError)
                missing=await session.call_tool('get_listing',{'listing_id':'absent'})
                self.assertTrue(missing.isError)
