# MixGate — Nym Mixnet RPC Gateway & Audit Console for BNB Chain

**MixGate** routes BNB Smart Chain wallet JSON-RPC queries, BEP-20 token reads, gas estimations, and signed raw transaction broadcasts through the **Nym mixnet** (`@nymproject/mix-fetch` + `@nymproject/mix-tunnel`), while enforcing a fail-closed runtime **Leak Guard** and strict **Content Security Policy** to prevent accidental clearnet fallback.

## Why Network Privacy Matters on BNB Chain

Even when users separate onchain addresses, standard BNB Chain wallets send JSON-RPC requests (`eth_getBalance`, `eth_call`, `eth_getTransactionCount`, `eth_sendRawTransaction`) directly from the user's IP address to public RPC endpoints. That lets RPC operators and passive network observers link wallet portfolios and signed transactions directly to a residential IP and timing fingerprint.

MixGate moves every identity-bearing BSC RPC flow onto the Nym 3-hop Sphinx mixnet and ships a verifiable routing audit console so anyone can inspect source-IP separation, bypass prevention, and latency overhead directly.

## Verified Routing Evidence (Live Run)

All measurements below were captured live against BNB Smart Chain Mainnet (Chain ID 56), BSC Testnet (Chain ID 97), and `api.ipify.org` via `npm run benchmark` (full machine-readable output in [`ROUTING_REPORT.md`](./ROUTING_REPORT.md) and [`public/routing-report.json`](./public/routing-report.json)):

- **Clearnet Source IP:** `14.163.204.106` (334 ms)
- **Nym Mixnet Exit IP:** `185.246.188.212` (6,554 ms) — **Verified different exit IP**
- **Tunnel Bring-up:** `9,100 ms` (auto-discovered Nym IPR v1.46.0)
- **Fail-Closed Leak Guard:** Direct `fetch("https://bsc-dataseed.bnbchain.org/")` intercepted and blocked before network egress.
- **4 Measured Flows (Clearnet vs Nym Mixnet):**
  1. **BSC Mainnet Head & Gas Oracle** (`eth_blockNumber` + `eth_gasPrice`): `583 ms` vs `7,642 ms` (verified live Block `#140429771`, `0.050 Gwei`)
  2. **BSC Mainnet Wallet & BEP-20 USDT Read** (`eth_getBalance` + `eth_call` `balanceOf`): `117 ms` vs `4,040 ms`
  3. **BSC Testnet Nonce & Gas Estimate** (`eth_chainId` + `eth_getTransactionCount` + `eth_estimateGas`): `406 ms` vs `14,003 ms` (`Chain 97, Nonce 0, GasEst 21000`)
  4. **Source-IP Echo Verification** (`GET api.ipify.org`): `334 ms` vs `6,554 ms`

## Architecture & BNB Chain Stack

- **Nym Transport (`src/core/nymBscTransport.ts`):** Uses `@nymproject/mix-fetch` v3.1.2 + `@nymproject/mix-tunnel` v0.3.7 in both Browser WebWorker Wasm and Node.js 22+. Includes an `ethers` v6 `FetchRequest` adapter (`createNymEthersProvider`) so standard Ethers providers route seamlessly over Nym.
- **Leak Guard & CSP (`src/core/leakGuard.ts` + `index.html`):** Wraps `window.fetch` and `XMLHttpRequest.prototype.open` at startup before app mount. Fail-Closed mode throws `LeakGuardError` on any accidental direct clearnet request to BSC RPC hosts, backed by a CSP `connect-src` directive that excludes all BSC RPC domains.
- **BNB Chain Standards:** Native support for BSC Mainnet (Chain ID 56) & BSC Testnet (Chain ID 97), BEP-20 ABI encoding (`balanceOf` for USDT `0x55d398...955` and WBNB `0xbb4CdB...95c`), `eth_estimateGas`, and `eth_sendRawTransaction` over Nym.

## Local Setup, Tests & Live Benchmark

```bash
npm install
npm test          # Runs 5 automated unit & verification tests
npm run benchmark # Re-runs live Clearnet vs Nym Mixnet 4-flow benchmark
npm run dev       # Starts local Vite dev server
npm run build     # Type-checks and builds static bundle to dist/
```

## Threat Model & Real vs. Simulated Scope

See [THREAT_MODEL.md](./THREAT_MODEL.md) for outbound flow classification, clearnet bootstrap exceptions, fail-closed Leak Guard + CSP enforcement, and exit-node trust boundaries.

| Component | Status | Verification |
| --- | --- | --- |
| Live 4-flow Nym Mixnet vs. Clearnet benchmark (`14.163.204.106` vs `185.246.188.212`) | **Real Live Run** | `ROUTING_REPORT.md` & `public/routing-report.json` |
| Fail-closed runtime Leak Guard + CSP (`connect-src` blocks BSC RPC hosts) | **Real** | `tests/mixgate.test.mjs` |
| `contracts/MixGateAuditRegistry.sol` (anchors SHA-256 report digest, `>= 3` flows, Leak Guard invariant; zero clearnet IP stored) | **Compiled & ABI-tested** (`solc 0.8.24`, 0 warnings) | `npm run compile`, `npm run estimate:gas`, `tests/auditContract.test.mjs` |
| BSC Testnet (`chainId 97`) audit registry deployment & E2E tx | **Script-ready** (awaiting testnet `tBNB`) | `npm run deploy:testnet` & `npm run e2e:testnet` |

## License

MIT
