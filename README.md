# Pocket Shelf 3.2.0

Extract this launcher into its own public directory. Keep private packages outside that directory. Serve it over HTTPS or run python3 -m http.server 8080 --bind 127.0.0.1 from that directory for desktop testing at http://localhost:8080/. A phone needs an HTTPS site. Install from the browser and import inside the installed app.

For an upgrade replace the launcher files at the same URL. Open online, close every launcher tab and installed window, then reopen online until My apps shows 3.2.0 and Offline ready. Do not clear site data. Existing v2 entries appear as Legacy. Different paths on one origin share IndexedDB. Use a separate host or port for staging. For future shell edits bump the visible version in index.html and cache version in sw.js together.

## Testing releases

Build once and send the exact ZIP to each device. Match title, version and ten SHA-256 digits in the shelf or viewer. The code identifies bytes, not authorship. Import keeps differing files side by side, even for the same version. Keep the last working build until both devices pass an airplane-mode restart, launch and attachment test. Remove old builds individually by code. No automatic sync. Changes inside a running app are temporary unless exported. Import saved HTML snapshots separately. Keep backups outside the browser.

## ZIP format

Use root index.html with inline scripts and styles. Optional package.json contains {"name":"Example","version":"1.0.0-test.1"}. For a bundled PDF use <a download="guide.pdf" href="{{asset:docs/guide.pdf}}">Download</a>. These tokens expand to data URLs on launch. Only referenced assets are retained. Ordinary relative links and fetch paths are unsupported. Use UTF-8, Store or Deflate, at most 256 entries and 64 MiB each for archive, expanded total and total asset references. Deflate requires browser DecompressionStream deflate-raw support. ZIP encryption and ZIP64 are unsupported.

Use trusted packages only. Storage and exports are unencrypted. The sandbox restricts direct storage and networking but allows popups and downloads. External links need connectivity.

## Offline PDF reader

Deploy reader.js, pdf.min.mjs and pdf.worker.min.mjs alongside the launcher. Serve .mjs as JavaScript. PDF.js 5.6.205 is included under the Apache 2.0 license (PDFJS-LICENSE). No CDN or build step is required.

From a trusted package, check window.pocketReader and call this on user action:

    parent.postMessage({type:'shelf:pdf', files:[{name:'Guide.pdf', url:'{{asset:docs/guide.pdf}}'}], index:0}, '*')

The parent accepts requests from the active frame only. Use PDF data URLs, a zero-based index and up to 100 files. Swipe between documents at Fit, scroll through pages, pinch or use +/- to zoom. Save exports a copy. Close returns to the same screen. Older packages with download-only links must opt in to the viewer. Use a fallback download when the reader is unavailable.

## Local preferences

A ZIP can opt in with a stable package.json app_id (lowercase letters, numbers, dots, hyphens or underscores). The first import that opens creates local state. Approve a new fingerprint only if you trust it to read and update that app's data. Cancel opens a session without access. Previously approved versions retain access. Removing a package leaves preferences available to later versions. Clearing site data erases both packages and preferences.

The app receives window.pocketState before its scripts run. Send parent.postMessage({type:'shelf:save',data:object},'*') to replace that JSON object (up to 131072 characters). Listen for shelf:saveError. Only the active frame can write to its assigned key. Use one open instance per app. Last save wins. State is local to the device and browser profile.
