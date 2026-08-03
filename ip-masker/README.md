# IP Address Masker

A local, no-backend web app that redacts IPv4 and IPv6 addresses found in
text, CSV, or JSON input. For each address found, only the first and
last segment is kept — every segment in between is replaced with the
literal `xxx`.

Everything runs client-side in the browser. Input never leaves your
machine — there is no server, no analytics, no network calls.

```
192.168.1.100                              -> 192.xxx.xxx.100
203.0.113.5/24                             -> 203.xxx.xxx.5/24
2001:0db8:85a3:0000:0000:8a2e:0370:7334    -> 2001:xxx:xxx:xxx:xxx:xxx:xxx:7334
2001:db8::1                                -> 2001:xxx::1
::ffff:192.168.1.1                         -> ::xxx:192.xxx.xxx.1
```

## Running it

No build step. Either:

- Open `index.html` directly in a browser, or
- Serve the folder with any static server, e.g. `python3 -m http.server`
  then visit `http://localhost:8000`.

## How it works

Input — pasted directly or loaded from a `.txt`/`.csv`/`.json`/`.log`
file — is treated as plain text. IPv4 and IPv6 addresses are found with
regular expressions and masked wherever they appear, so it works the
same way whether an address is a bare value, a CSV cell, a JSON string,
or embedded in a URL or log line — no format-specific parsing needed.

- **IPv4**: `a.b.c.d` becomes `a.xxx.xxx.d`. An optional CIDR suffix
  (`/24`) is preserved.
- **IPv6**: the first and last colon-separated group are kept; every
  other *non-empty* group becomes `xxx`. Compressed runs of zero groups
  (`::`) are left as `::` rather than expanded, since the compression
  notation itself doesn't reveal any address content beyond "some zeros
  were here." IPv4-mapped addresses (`::ffff:192.168.1.1`), zone IDs
  (`%eth0`), CIDR suffixes (`/64`), and bracketed forms (`[::1]:8080`,
  common in URLs) are all handled.

Because this is a generic text scrub rather than a validating parser,
it will also match numeric strings that merely look like an IP address
(e.g. some version strings) — a standard trade-off for this kind of
tool, same as any IP-matching regex.

## Project structure

```
index.html      UI: paste/upload input, mask, copy/download result
style.css       Styling (light/dark aware, responsive)
js/mask.js      Masking core: IPv4/IPv6 detection + redaction logic
js/app.js       UI wiring: file loading, clipboard, download
test/mask.test.js   Node-runnable sanity checks
```

Run the sanity checks with `node test/mask.test.js`.
