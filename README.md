# API Atlas v2

Search **2,697 public APIs** and **97 MCP servers** offline. Filter the community directory by access requirements, compare up to four listings and export the results for your project.

**[Download the offline app](https://github.com/TrustCore-AI-Systems/public-apis-v2/raw/refs/heads/downloads-v2.0.0/API-Atlas-v2-browser.zip)** · **[Download the full project](https://github.com/TrustCore-AI-Systems/public-apis-v2/raw/refs/heads/downloads-v2.0.0/public-apis-v2.zip)** · [v2.0.0 release notes](https://github.com/TrustCore-AI-Systems/public-apis-v2/releases/tag/v2.0.0)

Unzip the browser package and open `API-Atlas-v2.html`. Choose **FI** for Finnish. [All 26 local tests passed](TEST_RESULTS.md) · [Download checksums](https://github.com/TrustCore-AI-Systems/public-apis-v2/blob/downloads-v2.0.0/SHA256SUMS)

[Single HTML file](dist/index.html) · [51 categories](directory/README.md) · [MCP directory](directory/mcp-servers.md) · [Catalog JSON](data/catalog.json) · [Test report](TEST_RESULTS.md) · [Suomeksi](ALOITA.md)

### ☕ Support this free tool

Enjoy this tool? Buy me a coffee to support its development. Contributions are optional.

<a href="https://buymeacoffee.com/fastlanedev"><img src="https://raw.githubusercontent.com/TrustCore-AI-Systems/repo-galaxy/main/assets/buy-me-a-coffee.png" width="312" alt="Buy me a coffee"></a>

![API Atlas in dark mode with category filters, API cards and an offline search box](docs/API-Atlas-v2-preview.jpg)

## Start in your browser

If you prefer the single file, download `dist/index.html` and open it in a modern browser. GitHub displays the source on the file page. Use its download control to save the HTML. All data, scripts, fonts and icons are bundled. The browser directory needs no server, account, API key or installation.

1. Press `/` to focus search. Try `Open-Meteo`, `weather`, `sää` or a provider domain. Each word must match. Search covers names, descriptions, domains, categories and MCP transport or registry names. English and Finnish category names work in both interface languages. Press Escape in search to clear it.
2. Choose **No key + CORS**. This applies all three conditions together — no authentication, HTTPS marked yes and CORS marked yes. It returns **770 listings** in this snapshot. Try the [Weather](directory/weather.md) category with the same filter for **13** candidates.
3. Open a listing for the full text, provider URL and links to the original source lines. The bookmark saves a listing. The comparison control at the bottom of each card adds it to a side-by-side comparison. You can compare APIs with MCP servers.
4. Choose **Export** for JSON, CSV or Markdown. The export includes all filtered pages. To export a shortlist, bookmark the entries and switch to **Saved**. CSV includes the MIT notice in the first record's `source_license` field and protects formula-like prefixes.
5. Use **FI** to switch to Finnish. Descriptions stay in the original language. A theme button switches between dark and light mode.

Bookmarks, language, layout and theme use browser storage when available. Local-file behavior varies across browsers. Moving the file or clearing storage may remove access to saved items. Export a copy for long-term use.

## Browse on GitHub

| Explore | What you will find |
| --- | --- |
| [Development](directory/development.md) | 265 listings for developer projects |
| [Open Data](directory/open-data.md) | 112 open data sources |
| [Machine Learning](directory/machine-learning.md) | 75 machine learning APIs |
| [Weather](directory/weather.md) | 51 weather and climate APIs |
| [All categories](directory/README.md) | The complete category index |
| [MCP servers](directory/mcp-servers.md) | Reported authentication and stdio or HTTP transport |

## Search from the terminal

Use Python 3.10 or later from the extracted project directory. The CLI uses the standard library. The following commands search metadata locally.

```bash
python3 atlas.py "weather" --kind api --auth none --https yes --cors yes --limit 5
python3 atlas.py --category Weather --auth none --https yes --cors yes --json
python3 atlas.py --kind mcp --transport stdio --limit 5 --json
python3 atlas.py --id api-74567e6e13286957 --json
python3 atlas.py --categories
```

Use `--offset` and `--limit` for pagination. The CLI ranks exact and prefix matches first, then sorts by name. The browser also has a curated default order. Featured placement is an editorial choice. Source order and alphabetical options are available.

## Optional local MCP server

This project includes one read-only directory server. It exposes `search_catalog` for filtered results and `get_listing` for a record by ID. The 97 third-party servers are directory entries. The application does not install or run them.

The optional MCP dependency requires a separate Python environment. Installation normally uses the package index. The HTML and CLI work independently of it.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-mcp.txt
.venv/bin/python atlas_mcp.py
```

For an MCP client with stdio support, choose the absolute path to the virtual environment's Python executable as the command. Pass the absolute path of `atlas_mcp.py` as its single argument. The client can launch this process on demand. A manual launch waits for a protocol client on stdin.

Example tool arguments for `search_catalog` are below. The default result limit is five. The maximum is twenty.

```json
{"query":"sää","kind":"api","auth":"none","https":"yes","cors":"yes","limit":5}
```

Use a returned ID for `get_listing`.

```json
{"listing_id":"api-74567e6e13286957"}
```

The server reads the local snapshot. Third-party descriptions and links are untrusted metadata. Review external sites, permissions, pricing and terms independently before using a service or authorizing any action.

## Data and scope

API Atlas v2 is an independent adaptation of [public-apis/public-apis](https://github.com/public-apis/public-apis/blob/aadbc8c1ca992dd853fe93dfb79d0eae3aad7552/README.md) at commit `aadbc8c1`, dated 17 December 2026 UTC. The v2 label belongs to this project. The upstream maintainers have not endorsed this edition.

| Snapshot accounting | API | MCP |
| --- | ---: | ---: |
| Rows in directory tables | 2,729 | 99 |
| Omitted after editorial review | 29 | 2 |
| Duplicate rows consolidated | 3 | 0 |
| Distinct listings | **2,697** | **97** |

The importer skips sponsor material and additional promotional links. The [scope file](data/scope.json) records the omitted high-risk rows against the pinned README. Duplicate detection uses the type, case-folded name and normalized URL. Open-Meteo, IPstack and TasteDive retain links to both source rows. A category count can include a listing filed under another category. Two ambiguous CORS fields and one conflict were marked unknown.

`auth`, `https`, `cors` and `transport` reflect the source's claims. An HTTPS documentation page and the API's reported HTTPS support are different fields. A listing may point to a provider page, documentation or a repository. No availability, pricing, privacy, security or licensing checks were run against the listed services.

## Build and verification

The generated site and Markdown files are included. Rebuild them deterministically with Python. Run the tests with Python and Node.js 20+.

```bash
python3 tools/build.py
python3 tools/build.py --check
python3 -m unittest discover -s tests -v
node --test tests/*.test.js
```

The Python suite skips the MCP integration check if the optional SDK is missing. For the full run use the Python interpreter in the MCP environment. See the [test report](TEST_RESULTS.md) and [maintenance guide](docs/MAINTENANCE.md) for reproduction and refresh steps.

## Attribution

The upstream directory is MIT-licensed, copyright (c) 2022 public-apis. The original license is included in [third_party](third_party/PUBLIC-APIS-LICENSE.txt) and in the standalone file. See [third-party notices](NOTICE.md) for font, icon and map sources.
