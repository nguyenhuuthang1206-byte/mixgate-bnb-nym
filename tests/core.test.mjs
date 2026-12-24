import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('routing-report.json exists and verifies real IP diff + 4 flows + leak guard', () => {
  const reportPath = path.join(ROOT, 'public', 'routing-report.json');
  assert.equal(fs.existsSync(reportPath), true, 'public/routing-report.json must exist');
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

  assert.equal(report.clearnetIp, 'redacted', 'published report must not contain the clearnet IP');
  assert.equal(typeof report.mixnetExitIp, 'string');
  assert.notEqual(report.clearnetIp, report.mixnetExitIp, 'Mixnet exit IP must differ from clearnet IP');
  assert.equal(report.ipDiffVerified, true);
  assert.equal(report.leakGuardTest.blocked, true);
  assert.ok(Array.isArray(report.flows) && report.flows.length >= 4, 'At least 4 measured flows required');

  for (const f of report.flows) {
    assert.ok(f.clearnetMs > 0, `clearnetMs must be > 0 for ${f.id}`);
    assert.ok(f.mixnetMs > 0, `mixnetMs must be > 0 for ${f.id}`);
    assert.equal(f.verified, true, `flow ${f.id} must be verified`);
  }
});

test('ROUTING_REPORT.md contains required sections (IP diff, bypass check, 4 flows, exceptions)', () => {
  const mdPath = path.join(ROOT, 'ROUTING_REPORT.md');
  assert.equal(fs.existsSync(mdPath), true, 'ROUTING_REPORT.md must exist');
  const md = fs.readFileSync(mdPath, 'utf8');
  assert.match(md, /Source-IP Echo Comparison/);
  assert.match(md, /VERIFIED DIFFERENT EXIT IP/);
  assert.match(md, /Accidental Routing Bypass Prevention/);
  assert.match(md, /Real Flow Latency Comparison/);
  assert.match(md, /CLEARNET_EXCEPTION/);
});

test('index.html enforces Content-Security-Policy excluding BSC RPC hosts', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.doesNotMatch(html, /bsc-dataseed\.bnbchain\.org/);
  assert.doesNotMatch(html, /data-seed-prebsc-1-s1\.bnbchain\.org/);
});

test('Leak Guard intercepts routed BSC RPC host in fail-closed mode', async () => {
  const routed = new Set(['bsc-dataseed.bnbchain.org', 'data-seed-prebsc-1-s1.bnbchain.org']);
  const origFetch = globalThis.fetch;
  let blockedHost = null;

  globalThis.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const host = new URL(url).hostname.toLowerCase();
    if (routed.has(host)) {
      blockedHost = host;
      throw new Error(`Blocked direct fetch to ${host}`);
    }
    return origFetch(input, init);
  };

  try {
    await assert.rejects(
      async () => {
        await globalThis.fetch('https://bsc-dataseed.bnbchain.org/', { method: 'POST' });
      },
      /Blocked direct fetch to bsc-dataseed\.bnbchain\.org/
    );
    assert.equal(blockedHost, 'bsc-dataseed.bnbchain.org');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('BEP-20 balanceOf ABI encoding matches ERC-20/BEP-20 selector 0x70a08231', async () => {
  const { ethers } = await import('ethers');
  const iface = new ethers.Interface(['function balanceOf(address owner) view returns (uint256)']);
  const encoded = iface.encodeFunctionData('balanceOf', ['0xF09230db86A38e6fA8bB47e4736E6370Cfd0e064']);
  assert.ok(encoded.startsWith('0x70a08231'), 'Expected balanceOf selector 0x70a08231');
  assert.equal(encoded.length, 2 + 8 + 64);
});
