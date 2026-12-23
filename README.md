# Names That Time Forgot

<!-- coolcode:guide -->
Choose a province, territory or undersea area and search a name, feature type or reference locality. Open a mapped name to find nearby names, explore mapped historic places or look up provincial naming decisions in BC. Distances use published reference points. Use the official lookup for historical status.
<!-- /coolcode:guide -->

A browser-only atlas of the current official geographical names maintained by Natural Resources Canada. Search by name, feature type, reference locality, government-assigned key, or language label. Filter by province, territory or undersea area, and open a record for source coordinates and naming information. The map shows plottable results on the current page. Its dots represent reference coordinates, not a feature boundary or directions to an entrance.

## Nearby names

Try [Fort Langley](https://coolcode.ca/namesforget/#group=bc&near=49.168833,-122.573067&km=10). A nearby link requires a single area, a decimal latitude and longitude, and a radius of 1, 5, 10 or 25 km. The browser searches only the selected area's shards and sorts results by straight-line distance. Changing areas clears the radius. Areas across a border and names without coordinates are excluded. Text and type filters still work.

Outbound links use the chosen record’s own point, even if the original search was centred elsewhere. The nearby historic register covers only its mapped subset. Shipwrecks cover Nova Scotia. For BC points, review the prefilled details in BC Place Names before requesting provincial data. Proximity alone cannot establish that two records describe one place.

Run `node --test tests/*.test.mjs` for radius and link tests. With Playwright and Chromium available, run `python3 tests/browser_smoke.py` to verify the search worker with a small local dataset.

The [Canadian Geographical Names catalogue](https://open.canada.ca/data/en/dataset/e27c6eba-3c5d-4051-9db2-082dc6411c2c) links to the [official weekly zipped CSV exports](https://ftp.maps.canada.ca/pub/nrcan_rncan/vector/geobase_cgn_toponyme/prov_csv_eng/). This app uses the English-labelled national and undersea releases, preserves original name spellings and syllabic forms, and deduplicates by CGNDB unique key. Use the official lookup to explore historical name status. Names in this snapshot do not establish historical or current abandonment. Natural Resources Canada warns that the source contains some offensive historical terminology.

```sh
python3 scripts/build.py
python3 -m http.server --directory dist 8000
```

Open http://127.0.0.1:8000/. Python 3.11+ is used at build time. The runtime uses a recent browser's worker and gzip decompression support. Use `--inputs` with `canada.zip` and `undersea.zip` from the official sources to reproduce a specific snapshot. The manifest records source file hashes and dates.

GitHub Actions runs the official download and build on each deployment. The build writes compressed data shards grouped by area to `dist/data/`; visitors download only the needed area when a region is selected. The raw source ZIP and generated output stay outside Git. A failed download or malformed CSV stops deployment before replacing the previous site.

Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada/). Source: Natural Resources Canada. Base map outlines are [public-domain Natural Earth data](https://www.naturalearthdata.com/about/terms-of-use/).

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/namesforget/actions) with the [published freshness data](https://coolcode.ca/namesforget/data/manifest.json).
<!-- /schedule-reliability -->
