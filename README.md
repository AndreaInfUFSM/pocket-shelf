# Pocket Shelf

Serve this directory on its own HTTPS origin. For GitHub Pages, put its contents at the root of a dedicated repository, enable Pages from that branch and open the published URL with its trailing slash. Keep private HTML files out of the repository. For desktop development, use python3 -m http.server 8000 and visit http://localhost:8000/.

Install from your mobile browser, then open the installed launcher while online. Wait for Offline ready. Import trusted, self-contained UTF-8 .html or .htm files from the device. Close and reopen in airplane mode to verify. Imported apps are stored in IndexedDB under their filenames. Reimporting the same name offers replacement.

Apps run as sandboxed srcdoc documents. Inline scripts, styles, embedded images and downloads are supported subject to browser restrictions. External links can open in new tabs outside the sandbox. Network resources inside the frame, plugins and origin storage are restricted. This is not a security boundary for untrusted content. Only load trusted files. The launcher does not upload files. Storage is unencrypted and shared with scripts on the hosting origin. Browser cleanup or eviction can remove files. Keep original backups. Save edits using the imported app's own export feature and import the updated file before discarding your original.

For updates increment the cache version in sw.js, deploy, reopen online and close all existing windows before relaunching. Keep the same origin and path.
