import test from 'node:test';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';
import { compileAuditRegistry } from '../scripts/compile-audit.mjs';

test('MixGateAuditRegistry.sol compiles cleanly with solc 0.8.24 (0 errors, 0 warnings)', () => {
  const { artifact, warnings } = compileAuditRegistry({ writeArtifact: false });
  assert.equal(warnings.length, 0, `Unexpected compiler warnings: ${warnings.map((w) => w.message).join('; ')}`);
  assert.ok(artifact.bytecode.startsWith('0x') && artifact.bytecode.length > 200);

  const iface = new ethers.Interface(artifact.abi);
  for (const fn of ['anchorRoutingAudit', 'revokeAudit', 'verifyReportDigest']) {
    assert.ok(iface.getFunction(fn), `Missing function ${fn}`);
  }
  for (const err of ['InsufficientFlowCoverage', 'LeakGuardRequired', 'AuditAlreadyRevoked', 'UnauthorizedAuditor']) {
    assert.ok(iface.getError(err), `Missing custom error ${err}`);
  }
});

test('MixGateAuditRegistry ABI encodes anchorRoutingAudit and verifyReportDigest cleanly', () => {
  const { artifact } = compileAuditRegistry({ writeArtifact: false });
  const iface = new ethers.Interface(artifact.abi);
  const auditId = ethers.id('mixgate-audit-01');
  const digest = ethers.id('routing-report-json');
  const exitHash = ethers.id('nym-exit-ip');

  const d1 = iface.encodeFunctionData('anchorRoutingAudit', [auditId, digest, exitHash, 4, 8060, true]);
  const d2 = iface.encodeFunctionData('verifyReportDigest', [auditId, digest]);
  assert.ok(d1.startsWith('0x') && d2.startsWith('0x'));
});
