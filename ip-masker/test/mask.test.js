// Sanity checks for the IP masking core. Run with: node test/mask.test.js
var assert = require('assert');
var mask = require('../js/mask');

function check(label, input, expected) {
  var result = mask.maskText(input).output;
  assert.strictEqual(result, expected, label + '\n  input:    ' + input + '\n  expected: ' + expected + '\n  got:      ' + result);
}

// --- IPv4 ---
check('basic ipv4', '192.168.1.100', '192.xxx.xxx.100');
check('ipv4 in sentence', 'Server at 10.20.30.40 responded.', 'Server at 10.xxx.xxx.40 responded.');
check('ipv4 with cidr', '192.168.1.0/24', '192.xxx.xxx.0/24');
check('multiple ipv4 in csv row', '1.2.3.4,5.6.7.8\n', '1.xxx.xxx.4,5.xxx.xxx.8\n');
check('ipv4 in json value', '{"ip":"203.0.113.5"}', '{"ip":"203.xxx.xxx.5"}');
check('invalid octet not matched', 'version 999.1.1.1 build', 'version 999.1.1.1 build');
check('out-of-range octet not matched', '10.20.300.40 is not an ip', '10.20.300.40 is not an ip');

// --- IPv6 ---
check('full ipv6', '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
  '2001:xxx:xxx:xxx:xxx:xxx:xxx:7334');
check('compressed ipv6', '2001:db8::1', '2001:xxx::1');
check('loopback unchanged', 'ping ::1 ok', 'ping ::1 ok');
check('unspecified unchanged', 'bind to :: please', 'bind to :: please');
check('link-local with zone, no real middle content', 'fe80::1%eth0', 'fe80::1%eth0');
check('link-local with zone and real middle content', 'fe80:1234:5678::1%eth0', 'fe80:xxx:xxx::1%eth0');
check('ipv6 with cidr', '2001:db8::/32', '2001:xxx::/32');
check('bracketed ipv6 in url', 'http://[2001:db8::1]:8080/', 'http://[2001:xxx::1]:8080/');
check('ipv4-mapped ipv6', '::ffff:192.168.1.1', '::xxx:192.xxx.xxx.1');

// --- mixed / stats ---
(function () {
  var r = mask.maskText('client 10.0.0.1 talked to 2001:db8::1 and 172.16.0.9');
  assert.strictEqual(r.ipv4Count, 2, 'should count 2 ipv4 addresses');
  assert.strictEqual(r.ipv6Count, 1, 'should count 1 ipv6 address');
  assert.strictEqual(r.output, 'client 10.xxx.xxx.1 talked to 2001:xxx::1 and 172.xxx.xxx.9');
})();

console.log('All ip-masker sanity checks passed.');
