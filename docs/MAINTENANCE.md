# Reproducing API Atlas

The snapshot is fixed by [source.json](../data/source.json). Building the HTML and Markdown locally consumes only repository files. A separate import step reads a local copy of the exact [upstream README](https://github.com/public-apis/public-apis/blob/aadbc8c1ca992dd853fe93dfb79d0eae3aad7552/README.md). Preserve its original UTF-8 bytes and line endings.

## Verify the snapshot

Download the raw source separately if you want to check its provenance. Place it outside the project. Run the following in the project root and substitute the local file path.

```bash
python3 tools/import_catalog.py /path/to/README.md --check
python3 tools/build.py --check
python3 -m unittest discover -s tests -v
node --test tests/*.test.js
```

The importer checks the Git blob IDs of the upstream README and the distributed license. It rejects an unrecognized pin, an incompatible table layout, collisions or stale scope edits. It discards tracking parameters prefixed with `utm_` and merges matching rows. Human review remains necessary when source conventions change.

## Refresh deliberately

1. Review the new commit, upstream license, sponsor boundaries, field names, and changes to directory rows.
2. Update the source metadata and independently review the scope exclusions against the new README. Line numbers belong to a specific blob. Re-check category translations, icons, source notices and filter values.
3. Rebuild from the reviewed local README with `python3 tools/import_catalog.py /path/to/README.md`, then run `python3 tools/build.py`.
4. Review the changes to the JSON, category pages and all counts. If a category disappears, the builder will flag the obsolete page for review. Review snapshot-specific assertions and documentation before retesting.
5. Run both test suites, check the page offline and verify exports. Recreate checksums when packaging a new archive.

The optional globe generator accepts a local copy of [Natural Earth's land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), Git blob `04811d72fff2701ec67587e30ad8942675b511e3`. Run `python3 tools/earth.py /path/to/ne_110m_land.geojson` if you need to regenerate the checked-in mask.

## Formats

- `data/catalog.json` holds a schema version, source fingerprints, row counts and the normalized entries. Each entry has a stable ID for the same normalized name, type and URL. Source line numbers may change after a refresh.
- `directory/` is generated for Markdown readers. Some entries have several categories.
- `web/` contains the interface source. `dist/index.html` bundles the data, notices, icons, fonts, styles and scripts. Its content security policy restricts application network connections. External links can still be opened explicitly.
- `atlas.py` and `atlas_mcp.py` read the same JSON as the browser build. They do not execute content from listings.
- `SHA256SUMS` records the files in the distribution as packaged. Run `sha256sum -c SHA256SUMS` on the original extracted files to check for accidental changes. Checksums inside the archive do not authenticate the publisher.
