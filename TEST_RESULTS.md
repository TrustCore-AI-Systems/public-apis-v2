# API Atlas v2 · Verification

Test date 18 December 2026 in Helsinki. The dataset is pinned to [public-apis/public-apis at aadbc8c1](https://github.com/public-apis/public-apis/tree/aadbc8c1ca992dd853fe93dfb79d0eae3aad7552). All numbers describe this snapshot.

## Automated checks

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Python import, catalog, build, search, CLI and CSV round trip | 16 | 0 | 0 |
| Local MCP stdio integration | 1 | 0 | 0 |
| JavaScript search, sorting, filters and exports | 9 | 0 | 0 |
| **Total** | **26** | **0** | **0** |

The test environment used Python 3.12.16, mcp 1.29.0 and Node.js 24.24.0 on Linux. The local MCP test starts the directory in a subprocess, opens a client session, lists both tools and checks structured results for search and ID lookup. It also checks rejection of an unknown ID and a limit above 20.

## Independent checks

- Re-imported the pinned upstream Markdown locally. Both Git blob fingerprints matched. The normalized output matched the packaged catalog byte for byte.
- Rebuilt 54 outputs, including one HTML file, an index, 51 API category pages and one MCP directory page. The build comparison passed.
- Checked the syntax of all three browser JavaScript files. The portable document includes the source data, fonts, map, icons and license notices.
- Confirmed that the 2,828 upstream table rows reconcile to 2,794 unique records, 31 scope exclusions and three duplicate rows. Every retained source line belongs to exactly one record.

## Interactive Chrome checks

The managed preview served the same standalone HTML locally. Desktop checks covered the two interface languages, the two themes, grid and list views, pagination, source links, a two-item comparison, saving both items, persistence across reloads, removal and the empty state. A narrow-screen preview exercised 320, 390 and 580 CSS-pixel widths. These are viewport checks in Chrome.

| Interaction | Observed |
| --- | --- |
| Search `sää` | 51 results |
| Apply the no-auth, HTTPS and CORS preset without search terms | 770 results |
| Combine MCP registry Glama and stdio transport | 28 results |
| Open Open-Meteo details | Both source lines 1325 and 3306 present |
| Export all 770 filtered entries | JSON and CSV carried the same ordered IDs. Markdown included all 770 URLs. |

## Boundaries and reproduction

No third-party API calls, uptime probes, credential checks, purchases or third-party MCP server launches were performed. The desktop preview was served on loopback. Local file permissions and storage on specific end-user devices may vary. Cross-browser and physical-device coverage remain untested.

Run the commands in [the maintenance guide](docs/MAINTENANCE.md) to reproduce the checks. The integration test needs the optional Python SDK. The CSV round trip and JavaScript tests need Node.js. The browser checks above were performed manually through the test browser.

| Packaged file | SHA-256 |
| --- | --- |
| `dist/index.html` | `361709ce5729db654f7fcbee371d4cd6c702d1524dd7af8e2ebcafaeec91126e` |
| `data/catalog.json` | `cb67c107baf64631afddb0ccbeece7ece67bca307df863fa6a17fba448563043` |
