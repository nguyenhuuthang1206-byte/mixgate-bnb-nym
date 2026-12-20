export type BscNetworkId = 'mainnet' | 'testnet';

export interface BscNetworkConfig {
  id: BscNetworkId;
  chainId: number;
  chainIdHex: string;
  name: string;
  rpcUrl: string;
  rpcHost: string;
  explorerUrl: string;
  nativeSymbol: string;
  defaultAddress: string;
  tokens: Array<{
    symbol: string;
    name: string;
    address: string;
    decimals: number;
  }>;
}

export const BSC_NETWORKS: Record<BscNetworkId, BscNetworkConfig> = {
  mainnet: {
    id: 'mainnet',
    chainId: 56,
    chainIdHex: '0x38',
    name: 'BNB Smart Chain Mainnet',
    rpcUrl: 'https://bsc-dataseed.bnbchain.org/',
    rpcHost: 'bsc-dataseed.bnbchain.org',
    explorerUrl: 'https://bscscan.com',
    nativeSymbol: 'BNB',
    // Public BNB Chain Foundation / Binance Hot Wallet for instant read-only verification
    defaultAddress: '0xF09230db86A38e6fA8bB47e4736E6370Cfd0e064',
    tokens: [
      {
        symbol: 'USDT',
        name: 'Tether USD (BEP-20)',
        address: '0x55d398326f99059fF775485246999027B3197955',
        decimals: 18,
      },
      {
        symbol: 'WBNB',
        name: 'Wrapped BNB (BEP-20)',
        address: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
        decimals: 18,
      },
    ],
  },
  testnet: {
    id: 'testnet',
    chainId: 97,
    chainIdHex: '0x61',
    name: 'BNB Smart Chain Testnet',
    rpcUrl: 'https://data-seed-prebsc-1-s1.bnbchain.org:8545/',
    rpcHost: 'data-seed-prebsc-1-s1.bnbchain.org',
    explorerUrl: 'https://testnet.bscscan.com',
    nativeSymbol: 'tBNB',
    defaultAddress: '0xF09230db86A38e6fA8bB47e4736E6370Cfd0e064',
    tokens: [],
  },
};

export const ECHO_IP_URL = 'https://api.ipify.org?format=json';
export const ECHO_IP_HOST = 'api.ipify.org';

/**
 * Hosts that MUST NEVER be contacted over direct clearnet window.fetch / XHR.
 * Enforced by installLeakGuard() and Content-Security-Policy connect-src.
 */
export const ROUTED_HOSTS: ReadonlyArray<string> = [
  'bsc-dataseed.bnbchain.org',
  'bsc-dataseed1.bnbchain.org',
  'bsc-dataseed2.bnbchain.org',
  'data-seed-prebsc-1-s1.bnbchain.org',
  'data-seed-prebsc-2-s1.bnbchain.org',
  'bsc-testnet-rpc.publicnode.com',
  'bsc-rpc.publicnode.com',
];

export interface OutboundFlowEntry {
  id: string;
  flow: string;
  host: string;
  transport: 'MIXNET' | 'CLEARNET_EXCEPTION';
  carriesUserIdentity: boolean;
  rationale: string;
}

export const OUTBOUND_FLOW_REGISTRY: ReadonlyArray<OutboundFlowEntry> = [
  {
    id: 'bsc-mainnet-rpc',
    flow: 'BSC Mainnet JSON-RPC (head, balance, BEP-20 eth_call, nonce, gas, raw tx)',
    host: 'bsc-dataseed.bnbchain.org',
    transport: 'MIXNET',
    carriesUserIdentity: true,
    rationale:
      'Routed exclusively via @nymproject/mix-fetch over Sphinx packets + IPR exit gateway so the RPC provider cannot link wallet addresses or signed broadcasts to the user IP.',
  },
  {
    id: 'bsc-testnet-rpc',
    flow: 'BSC Testnet JSON-RPC (Chain ID 97 balance, nonce, gas estimation, raw tx)',
    host: 'data-seed-prebsc-1-s1.bnbchain.org',
    transport: 'MIXNET',
    carriesUserIdentity: true,
    rationale:
      'Routed exclusively via @nymproject/mix-fetch. Direct clearnet calls are blocked by Leak Guard (fail-closed) and CSP.',
  },
  {
    id: 'ip-echo-mixnet',
    flow: 'Mixnet Exit-IP Verification (api.ipify.org)',
    host: 'api.ipify.org',
    transport: 'MIXNET',
    carriesUserIdentity: false,
    rationale:
      'Used inside the Routing Audit panel to prove the outbound exit IP seen by an echo service differs from the user clearnet IP.',
  },
  {
    id: 'ip-echo-clearnet',
    flow: 'Clearnet Baseline Echo (explicit audit comparison only)',
    host: 'api.ipify.org (clearnet baseline)',
    transport: 'CLEARNET_EXCEPTION',
    carriesUserIdentity: false,
    rationale:
      'Optional clearnet baseline requested only when the user explicitly clicks "Run IP Echo & Latency Benchmark" to compare source IP with vs without the mixnet. Carries zero wallet address or account metadata.',
  },
  {
    id: 'nym-gateway-bootstrap',
    flow: 'Nym Mixnet Entry Gateway WebSocket & Topology Discovery',
    host: 'validator.nymtech.net / wss://<entry-gateway>:9000-9001',
    transport: 'CLEARNET_EXCEPTION',
    carriesUserIdentity: false,
    rationale:
      'Required transport bootstrap for @nymproject/mix-tunnel to establish the encrypted Sphinx entry tunnel. Entry gateway only sees encrypted Sphinx packets, never destination RPC hosts or wallet payloads.',
  },
  {
    id: 'static-origin',
    flow: 'Static Web App Bundle & Local Assets (GitHub Pages)',
    host: 'Self-hosted static origin (./)',
    transport: 'CLEARNET_EXCEPTION',
    carriesUserIdentity: false,
    rationale:
      'Static HTML/JS/CSS/WASM delivery from the application origin. Contains no wallet queries, no analytics scripts, and no third-party iframes.',
  },
];
