# Pocket Shelf 3.0.0

Extract this launcher into its own public directory. Keep private packages outside that directory. Serve it over HTTPS or run python3 -m http.server 8080 --bind 127.0.0.1 from that directory for desktop testing at http://localhost:8080/. A phone needs an HTTPS site. Install from the browser and import inside the installed app.

For an upgrade replace the launcher files at the same URL. Open online, close every launcher tab and installed window, then reopen online until My apps shows 3.0.0 and Offline ready. Do not clear site data. Existing v2 entries appear as Legacy. Different paths on one origin share IndexedDB. Use a separate host or port for staging. For future shell edits bump the visible version in index.html and cache version in sw.js together.

## Testing releases

Build once and send the exact ZIP to each device. Match title, version and ten SHA-256 digits in the shelf or viewer. The code identifies bytes, not authorship. Import keeps differing files side by side, even for the same version. Keep the last working build until both devices pass an airplane-mode restart, launch and attachment test. Remove old builds individually by code. No automatic sync. Changes inside a running app are temporary unless exported. Import saved HTML snapshots separately. Keep backups outside the browser.

## ZIP format

Use root index.html with inline scripts and styles. Optional package.json contains {"name":"Example","version":"1.0.0-test.1"}. For a bundled PDF use <a download="guide.pdf" href="{{asset:docs/guide.pdf}}">Download</a>. These tokens expand to data URLs on launch. Only referenced assets are retained. Ordinary relative links and fetch paths are unsupported. Use UTF-8, Store or Deflate, at most 256 entries and 64 MiB each for archive, expanded total and total asset references. Deflate requires browser DecompressionStream deflate-raw support. ZIP encryption and ZIP64 are unsupported.

Use trusted packages only. Storage and exports are unencrypted. The sandbox restricts direct storage and networking but allows popups and downloads. External links need connectivity.
