import { ethers } from 'ethers';
import { BSC_NETWORKS, BscNetworkId, ECHO_IP_URL } from './config';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface JsonRpcResponse<T = string> {
  jsonrpc: string;
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

export interface ChainHeadSnapshot {
  networkId: BscNetworkId;
  chainId: number;
  blockNumber: number;
  gasPriceWei: bigint;
  gasPriceGwei: string;
  latencyMs: number;
  transport: 'mixnet' | 'clearnet';
  rpcUrl: string;
}

export interface TokenBalanceEntry {
  symbol: string;
  name: string;
  contractAddress: string;
  rawBalance: string;
  formatted: string;
  decimals: number;
}

export interface WalletPortfolioSnapshot {
  networkId: BscNetworkId;
  address: string;
  nativeSymbol: string;
  nativeBalanceWei: string;
  nativeBalanceFormatted: string;
  nonce: number;
  tokens: TokenBalanceEntry[];
  latencyMs: number;
  transport: 'mixnet' | 'clearnet';
}

export interface GasEstimateSnapshot {
  networkId: BscNetworkId;
  from: string;
  to: string;
  gasUnits: string;
  latencyMs: number;
  transport: 'mixnet' | 'clearnet';
}

export interface EchoIpResult {
  ip: string;
  latencyMs: number;
  transport: 'mixnet' | 'clearnet';
  endpoint: string;
}

const BEP20_IFACE = new ethers.Interface([
  'function balanceOf(address owner) view returns (uint256)',
]);

let rpcIdCounter = 1;

export async function bscJsonRpc<T = string>(
  rpcUrl: string,
  method: string,
  params: unknown[],
  fetchFn: FetchLike
): Promise<T> {
  const id = rpcIdCounter++;
  const res = await fetchFn(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });

  if (!res.ok) {
    throw new Error(`BSC RPC HTTP ${res.status} for ${method}`);
  }

  const payload = (await res.json()) as JsonRpcResponse<T>;
  if (payload.error) {
    throw new Error(`BSC RPC error ${payload.error.code}: ${payload.error.message}`);
  }
  if (payload.result === undefined) {
    throw new Error(`BSC RPC missing result for ${method}`);
  }
  return payload.result;
}

/**
 * Creates an ethers.js v6 JsonRpcProvider whose underlying HTTP transport is
 * routed through the provided Nym mixFetch function.
 */
export function createNymEthersProvider(
  networkId: BscNetworkId,
  mixFetchFn: FetchLike
): ethers.JsonRpcProvider {
  const net = BSC_NETWORKS[networkId];
  const fetchReq = new ethers.FetchRequest(net.rpcUrl);
  fetchReq.getUrlFunc = async (req: ethers.FetchRequest) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      headers[k] = String(v);
    }
    const bodyBytes = req.body;
    const response = await mixFetchFn(req.url, {
      method: req.method,
      headers,
      body: bodyBytes ? new TextDecoder().decode(bodyBytes) : undefined,
    });
    const text = await response.text();
    const resHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      resHeaders[key.toLowerCase()] = value;
    });
    return {
      statusCode: response.status,
      statusMessage: response.statusText || 'OK',
      headers: resHeaders,
      body: new TextEncoder().encode(text),
    };
  };
  return new ethers.JsonRpcProvider(fetchReq, net.chainId, { staticNetwork: true });
}

export async function fetchChainHead(
  networkId: BscNetworkId,
  fetchFn: FetchLike,
  transport: 'mixnet' | 'clearnet' = 'mixnet'
): Promise<ChainHeadSnapshot> {
  const net = BSC_NETWORKS[networkId];
  const t0 = performance.now();
  const [chainHex, blockHex, gasHex] = await Promise.all([
    bscJsonRpc<string>(net.rpcUrl, 'eth_chainId', [], fetchFn),
    bscJsonRpc<string>(net.rpcUrl, 'eth_blockNumber', [], fetchFn),
    bscJsonRpc<string>(net.rpcUrl, 'eth_gasPrice', [], fetchFn),
  ]);
  const latencyMs = Math.round(performance.now() - t0);
  const gasPriceWei = BigInt(gasHex);

  return {
    networkId,
    chainId: parseInt(chainHex, 16),
    blockNumber: parseInt(blockHex, 16),
    gasPriceWei,
    gasPriceGwei: Number(ethers.formatUnits(gasPriceWei, 'gwei')).toFixed(3),
    latencyMs,
    transport,
    rpcUrl: net.rpcUrl,
  };
}

export async function fetchWalletPortfolio(
  address: string,
  networkId: BscNetworkId,
  fetchFn: FetchLike,
  transport: 'mixnet' | 'clearnet' = 'mixnet'
): Promise<WalletPortfolioSnapshot> {
  if (!ethers.isAddress(address)) {
    throw new Error(`Invalid BNB Chain address: ${address}`);
  }
  const checksummed = ethers.getAddress(address);
  const net = BSC_NETWORKS[networkId];
  const t0 = performance.now();

  const balanceCallData = BEP20_IFACE.encodeFunctionData('balanceOf', [checksummed]);

  const [nativeHex, nonceHex, ...tokenHexes] = await Promise.all([
    bscJsonRpc<string>(net.rpcUrl, 'eth_getBalance', [checksummed, 'latest'], fetchFn),
    bscJsonRpc<string>(net.rpcUrl, 'eth_getTransactionCount', [checksummed, 'latest'], fetchFn),
    ...net.tokens.map((token) =>
      bscJsonRpc<string>(
        net.rpcUrl,
        'eth_call',
        [{ to: token.address, data: balanceCallData }, 'latest'],
        fetchFn
      )
    ),
  ]);

  const latencyMs = Math.round(performance.now() - t0);
  const nativeWei = BigInt(nativeHex);

  const tokens: TokenBalanceEntry[] = net.tokens.map((token, idx) => {
    const rawHex = tokenHexes[idx] || '0x0';
    const rawBig = rawHex === '0x' ? 0n : BigInt(rawHex);
    const formatted = Number(ethers.formatUnits(rawBig, token.decimals)).toFixed(4);
    return {
      symbol: token.symbol,
      name: token.name,
      contractAddress: token.address,
      rawBalance: rawBig.toString(),
      formatted,
      decimals: token.decimals,
    };
  });

  return {
    networkId,
    address: checksummed,
    nativeSymbol: net.nativeSymbol,
    nativeBalanceWei: nativeWei.toString(),
    nativeBalanceFormatted: Number(ethers.formatEther(nativeWei)).toFixed(6),
    nonce: parseInt(nonceHex, 16),
    tokens,
    latencyMs,
    transport,
  };
}

export async function estimateTransferGas(
  from: string,
  to: string,
  valueBnb: string,
  networkId: BscNetworkId,
  fetchFn: FetchLike,
  transport: 'mixnet' | 'clearnet' = 'mixnet'
): Promise<GasEstimateSnapshot> {
  if (!ethers.isAddress(from) || !ethers.isAddress(to)) {
    throw new Error('Both sender and recipient must be valid BNB Chain addresses');
  }
  const net = BSC_NETWORKS[networkId];
  const valueHex = ethers.toQuantity(ethers.parseEther(valueBnb || '0'));
  const t0 = performance.now();
  const gasHex = await bscJsonRpc<string>(
    net.rpcUrl,
    'eth_estimateGas',
    [{ from: ethers.getAddress(from), to: ethers.getAddress(to), value: valueHex }],
    fetchFn
  );
  const latencyMs = Math.round(performance.now() - t0);
  return {
    networkId,
    from: ethers.getAddress(from),
    to: ethers.getAddress(to),
    gasUnits: BigInt(gasHex).toString(),
    latencyMs,
    transport,
  };
}

export async function broadcastSignedTransaction(
  rawTxHex: string,
  networkId: BscNetworkId,
  fetchFn: FetchLike
): Promise<{ txHash: string; latencyMs: number; explorerUrl: string }> {
  const cleaned = rawTxHex.trim();
  if (!/^0x[0-9a-fA-F]{64,}$/.test(cleaned)) {
    throw new Error('Signed raw transaction must be a valid 0x-prefixed RLP hex string');
  }
  const net = BSC_NETWORKS[networkId];
  const t0 = performance.now();
  const txHash = await bscJsonRpc<string>(
    net.rpcUrl,
    'eth_sendRawTransaction',
    [cleaned],
    fetchFn
  );
  const latencyMs = Math.round(performance.now() - t0);
  return {
    txHash,
    latencyMs,
    explorerUrl: `${net.explorerUrl}/tx/${txHash}`,
  };
}

export async function fetchEchoIp(
  fetchFn: FetchLike,
  transport: 'mixnet' | 'clearnet'
): Promise<EchoIpResult> {
  const t0 = performance.now();
  const res = await fetchFn(ECHO_IP_URL, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`IP echo HTTP ${res.status}`);
  }
  const json = (await res.json()) as { ip?: string };
  if (!json.ip) {
    throw new Error('IP echo service returned empty payload');
  }
  return {
    ip: json.ip,
    latencyMs: Math.round(performance.now() - t0),
    transport,
    endpoint: ECHO_IP_URL,
  };
}
