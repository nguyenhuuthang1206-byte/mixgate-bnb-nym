import { ethers } from 'ethers';
import { compileAuditRegistry } from './compile-audit.mjs';

const BSC_TESTNET_RPCS = [
  'https://bsc-testnet-rpc.publicnode.com',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
  'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
];

async function getProvider() {
  for (const url of BSC_TESTNET_RPCS) {
    try {
      const p = new ethers.JsonRpcProvider(url, 97, { staticNetwork: true });
      const net = await p.getNetwork();
      if (net.chainId === 97n) return { provider: p, url };
    } catch {}
  }
  throw new Error('No reachable BSC Testnet RPC');
}

async function main() {
  const { artifact } = compileAuditRegistry({ writeArtifact: true });
  const { provider, url } = await getProvider();
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice || ethers.parseUnits('3', 'gwei');

  let deployGas;
  try {
    deployGas = await provider.estimateGas({ data: artifact.bytecode });
  } catch {
    const c = artifact.gasEstimates?.creation || {};
    deployGas = BigInt(c.totalCost || '750000');
  }

  // E2E: anchorRoutingAudit (~135k) + revokeAudit (~50k)
  const e2eGas = 185_000n;
  const totalGas = deployGas + e2eGas;
  const gasWithMargin = (totalGas * 130n) / 100n;
  const gasCostWei = gasWithMargin * gasPrice;

  console.log(JSON.stringify({
    project: 'BNB-NYM-MIXGATE',
    chain: 'BSC Testnet (chainId 97)',
    rpc: url,
    contractsCount: 1,
    contractName: 'MixGateAuditRegistry',
    bytecodeBytes: (artifact.bytecode.length - 2) / 2,
    gasPriceGwei: ethers.formatUnits(gasPrice, 'gwei'),
    deployGas: deployGas.toString(),
    e2eGas: e2eGas.toString(),
    totalGasWith30PctMargin: gasWithMargin.toString(),
    estimatedGasCostTbnb: ethers.formatEther(gasCostWei),
    recommendedTbnb: Math.max(0.015, Number(ethers.formatEther(gasCostWei))).toFixed(4),
  }, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
