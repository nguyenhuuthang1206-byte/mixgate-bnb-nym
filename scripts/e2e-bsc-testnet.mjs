import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEPLOY_FILE = path.join(ROOT, 'deployments', 'bsc-testnet.json');
const ARTIFACT_FILE = path.join(ROOT, 'artifacts', 'MixGateAuditRegistry.json');
const REPORT_FILE = path.join(ROOT, 'public', 'routing-report.json');

const BSC_TESTNET_RPCS = [
  process.env.BSC_TESTNET_RPC,
  'https://bsc-testnet-rpc.publicnode.com',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
].filter(Boolean);

async function connectRpc() {
  for (const url of BSC_TESTNET_RPCS) {
    try {
      const provider = new ethers.JsonRpcProvider(url, 97, { staticNetwork: true });
      await provider.getBlockNumber();
      return { provider, url };
    } catch {}
  }
  throw new Error('No reachable BSC Testnet RPC');
}

async function main() {
  const pk = process.env.DEPLOYER_PRIVATE_KEY;
  if (!pk) throw new Error('Missing DEPLOYER_PRIVATE_KEY');
  if (!fs.existsSync(DEPLOY_FILE)) throw new Error('Run deploy:testnet first');

  const deployment = JSON.parse(fs.readFileSync(DEPLOY_FILE, 'utf8'));
  const artifact = JSON.parse(fs.readFileSync(ARTIFACT_FILE, 'utf8'));
  const reportRaw = fs.readFileSync(REPORT_FILE, 'utf8');
  const reportDigest = '0x' + crypto.createHash('sha256').update(reportRaw).digest('hex');
  const exitIpHash = ethers.id('nym-exit:185.246.188.212');

  const { provider } = await connectRpc();
  const wallet = new ethers.Wallet(pk, provider);
  const reg = new ethers.Contract(deployment.address, artifact.abi, wallet);

  const auditId = ethers.id(`mixgate-audit-${Date.now()}`);

  // Negative check #1: < 3 flows must revert
  let rejectedLowFlows = false;
  try {
    await reg.anchorRoutingAudit.staticCall(auditId, reportDigest, exitIpHash, 2, 7000, true);
  } catch {
    rejectedLowFlows = true;
  }

  // Negative check #2: leakGuardEnforced == false must revert
  let rejectedNoLeakGuard = false;
  try {
    await reg.anchorRoutingAudit.staticCall(auditId, reportDigest, exitIpHash, 4, 7000, false);
  } catch {
    rejectedNoLeakGuard = true;
  }

  // Anchor real 4-flow Nym routing-report.json digest
  const anchorTx = await reg.anchorRoutingAudit(auditId, reportDigest, exitIpHash, 4, 8060, true);
  const anchorReceipt = await anchorTx.wait(1);
  const verified = await reg.verifyReportDigest(auditId, reportDigest);

  console.log(JSON.stringify({
    registry: deployment.address,
    auditId,
    reportDigest,
    anchorTx: `https://testnet.bscscan.com/tx/${anchorTx.hash}`,
    anchorBlock: anchorReceipt.blockNumber,
    checks: { rejectedLowFlows, rejectedNoLeakGuard, verified },
    remainingDeployerTbnb: ethers.formatEther(await provider.getBalance(wallet.address)),
  }, null, 2));
}

main().catch((err) => {
  console.error('E2E error:', err.message);
  process.exit(1);
});
