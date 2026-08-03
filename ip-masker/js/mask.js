/**
 * IP address masking core.
 *
 * Rule: for any IPv4 or IPv6 address found in arbitrary text, keep only
 * the first and last address segment (octet for IPv4, hextet/group for
 * IPv6) and replace every segment in between with the literal "xxx".
 * Optional CIDR suffixes (/24, /64) and IPv6 zone IDs (%eth0) are kept
 * as-is, appended after the masked address.
 *
 * Works purely as text substitution, so it applies uniformly whether the
 * input is plain text, a CSV file, or a JSON file — addresses are found
 * and masked wherever they appear (values, keys, log lines, quoted CSV
 * fields, etc.) without needing to parse the surrounding format.
 */
(function (root) {
  'use strict';

  var IPV4_OCTET = '(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])';

  // Whole-address IPv4 pattern, with an optional CIDR suffix. Guarded so
  // it doesn't grab a piece of a longer number/version string, and the
  // CIDR suffix only matches when it looks like a real prefix length
  // (0-32) not followed by more digits/slashes (e.g. a URL path).
  var IPV4_SRC =
    '(?:' + IPV4_OCTET + '\\.' + IPV4_OCTET + '\\.' + IPV4_OCTET + '\\.' + IPV4_OCTET + ')' +
    '(?:/(?:3[0-2]|[12]?[0-9])(?![\\d/]))?';

  var HEX = '[0-9a-fA-F]{1,4}';

  // Well-known comprehensive IPv6 alternation (covers full, compressed,
  // and IPv4-embedded/mapped forms), assembled without ^/$ anchors so it
  // can be scanned inline within arbitrary text.
  var IPV6_ALTS = [
    '(?:' + HEX + ':){7}' + HEX,                                   // 1:2:3:4:5:6:7:8
    '(?:' + HEX + ':){1,7}:',                                      // 1::  ... 1:2:3:4:5:6:7::
    '(?:' + HEX + ':){1,6}:' + HEX,                                 // 1::8  1:2:3:4:5:6::8
    '(?:' + HEX + ':){1,5}(?::' + HEX + '){1,2}',                   // 1::7:8 ...
    '(?:' + HEX + ':){1,4}(?::' + HEX + '){1,3}',                   // 1::6:7:8 ...
    '(?:' + HEX + ':){1,3}(?::' + HEX + '){1,4}',                   // 1::5:6:7:8 ...
    '(?:' + HEX + ':){1,2}(?::' + HEX + '){1,5}',                   // 1::4:5:6:7:8 ...
    HEX + ':(?:(?::' + HEX + '){1,6})',                             // 1::3:4:5:6:7:8
    ':(?:(?::' + HEX + '){1,7}|:)',                                 // ::2:3:4:5:6:7:8  ::
    'fe80:(?::' + HEX.replace('{1,4}', '{0,4}') + '){0,4}%[0-9a-zA-Z]+', // fe80::7:8%eth0
    '::(?:ffff(?::0{1,4})?:)?' + IPV4_SRC.replace(/\(\?:\/.*\)\?$/, ''), // ::ffff:192.168.1.1
    '(?:' + HEX + ':){1,4}:' + IPV4_SRC.replace(/\(\?:\/.*\)\?$/, '')   // 2001:db8::192.0.2.33
  ].join('|');

  var IPV6_SRC = '\\[?(?:' + IPV6_ALTS + ')(?:%[0-9a-zA-Z]+)?(?:/(?:12[0-8]|1[01][0-9]|[1-9]?[0-9])(?![\\d/]))?\\]?';

  var IPV4_RE = new RegExp('(?<![\\w.])' + IPV4_SRC + '(?![\\w.])', 'g');
  var IPV6_RE = new RegExp('(?<![\\w:])' + IPV6_SRC + '(?![\\w:])', 'gi');

  function splitSuffix(str, re) {
    var m = str.match(re);
    if (m) return { base: str.slice(0, m.index), suffix: m[0] };
    return { base: str, suffix: '' };
  }

  function maskIPv4(addr) {
    var cidr = splitSuffix(addr, /\/\d{1,2}$/);
    var parts = cidr.base.split('.');
    if (parts.length !== 4) return addr;
    return [parts[0], 'xxx', 'xxx', parts[3]].join('.') + cidr.suffix;
  }

  function maskIPv6(addr) {
    var withoutBrackets = addr;
    var hadBrackets = false;
    if (withoutBrackets.charAt(0) === '[' && withoutBrackets.charAt(withoutBrackets.length - 1) === ']') {
      withoutBrackets = withoutBrackets.slice(1, -1);
      hadBrackets = true;
    }

    var cidr = splitSuffix(withoutBrackets, /\/\d{1,3}$/);
    var core = cidr.base;

    var zone = '';
    var pctIdx = core.indexOf('%');
    if (pctIdx !== -1) {
      zone = core.slice(pctIdx);
      core = core.slice(0, pctIdx);
    }

    if (core === '::' || core === '') {
      // Unspecified address (or nothing left after stripping) — no
      // meaningful segments to mask.
      return addr;
    }

    var tokens = core.split(':');
    if (tokens.length < 2) {
      return addr;
    }

    var lastIdx = tokens.length - 1;
    var masked = tokens.map(function (tok, i) {
      if (i === 0 || i === lastIdx) {
        if (tok.indexOf('.') !== -1) return maskIPv4(tok);
        return tok;
      }
      if (tok === '') {
        // Part of a "::" zero-run — already reveals nothing beyond its
        // own presence, so leave the compression notation intact.
        return '';
      }
      return 'xxx';
    });

    var result = masked.join(':') + zone + cidr.suffix;
    return hadBrackets ? '[' + result + ']' : result;
  }

  function maskText(text) {
    var ipv4Count = 0;
    var ipv6Count = 0;

    var afterV6 = text.replace(IPV6_RE, function (m) {
      ipv6Count++;
      return maskIPv6(m);
    });

    var afterV4 = afterV6.replace(IPV4_RE, function (m) {
      ipv4Count++;
      return maskIPv4(m);
    });

    return {
      output: afterV4,
      ipv4Count: ipv4Count,
      ipv6Count: ipv6Count
    };
  }

  var api = {
    maskText: maskText,
    maskIPv4: maskIPv4,
    maskIPv6: maskIPv6,
    IPV4_RE: IPV4_RE,
    IPV6_RE: IPV6_RE
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.IPMasker = api;
  }
})(typeof window !== 'undefined' ? window : this);
