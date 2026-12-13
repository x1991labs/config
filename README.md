# x1991 Config

[Compare .env files](https://config.x1991.app) in your browser. Free, with no account, upload step, or paid features.

Open a template and a target file. x1991 Config shows missing, changed, extra and matching keys. It masks your values until you switch on **Show values**. Pasted text is visible while editing. **Copy report** includes the names and statuses of all differing keys, even when filtered. Review the names before you share them.

## Run offline

Download the repository, unzip it and open `public/index.html` in a recent browser. The app runs from disk with no build, dependencies to install or web server. The fonts and mark ship with it. You can disconnect before opening any files.

## Check the data path

- [compare.js](public/compare.js) parses plain text into maps, compares them and creates the report.
- [app.js](public/app.js) reads files using the browser File API and renders text with DOM methods. It keeps the comparison in memory. Clear files or close the tab when done.
- [index.html](public/index.html) and [the hosting headers](public/_headers) set a content security policy with `connect-src 'none'`. There is no analytics SDK, stored session, service worker or application backend. Opening the hosted site makes ordinary requests for static assets. GitHub and x1991 links navigate externally when clicked.
- For a manual check, open the Network panel after the page loads, clear the log, then compare synthetic data. Look for any new requests. You can also inspect the source and use your own offline copy. A repository alone cannot guarantee what a server will return in the future.

Your browser, extensions and clipboard can access data you make available to them. Use a trusted environment. Avoid posting real configuration in issues, logs or screenshots.

## Parsing rules

Use UTF-8 text with one `KEY=value` assignment per line. Keys are case sensitive. Letters and underscores can start keys. Digits, dots and hyphens are also allowed after the first character. Empty values count as present. x1991 Config accepts an optional `export` prefix, comments and quoted multiline strings. Quote values containing a literal #. Double quotes support escaped double quotes, backslashes, newlines and carriage returns. Commands and variable references stay literal.

The last duplicate wins. x1991 Config flags malformed assignments and skips them. An unmatched opening quote consumes the remaining lines, so resolve warnings before trusting a diff. The comparison uses parsed strings. It does not infer a runtime's expansion rules or validate secret values.

## Tests

Run `node --test tests/compare.test.cjs` with a recent Node.js release.

For the optional browser checks, install Playwright locally and run the test with Chromium.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
node tests/browser.cjs https://config.x1991.app/
```

The test uses synthetic strings. It checks the comparison flow, masking, report, mobile widths and network requests after startup.

## Hosting and license

Serve the exact contents of `public/` as static files. Configure your host to apply the policy in `public/_headers`. The app code is [MIT licensed](LICENSE). Familjen Grotesk and Geist Mono are bundled under their respective SIL Open Font Licenses in [public](public/).

## Support

All features are free. [Leave an optional one-time tip](https://buy.stripe.com/dRm7sN3IK3NOfJUgTPgIo01) to support x1991.
