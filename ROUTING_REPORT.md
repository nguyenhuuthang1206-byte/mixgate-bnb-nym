# MixGate — Nym Mixnet Routing & Verification Report

Generated: `2026-12-20T10:04:16.539Z`  
SDK: `@nymproject/mix-fetch@3.1.2 + @nymproject/mix-tunnel@0.3.7`  
Tunnel Bring-up: `9100 ms`  
Exit Gateway / IPR: `Auto-discovered Nym IPR v1.46.0 (Sphinx 3-hop mixnet)`

## 1. Source-IP Echo Comparison

| Path | Echo Service | Observed Source IP | Verification |
| --- | --- | --- | --- |
| Direct Clearnet (baseline) | `https://api.ipify.org?format=json` | `14.163.204.106` | Baseline host IP |
| Nym Mixnet (`mixFetch`) | `https://api.ipify.org?format=json` | `185.246.188.212` | **VERIFIED DIFFERENT EXIT IP** |

## 2. Accidental Routing Bypass Prevention (Leak Guard + CSP)

- **Runtime Leak Guard:** `installLeakGuard({ failClosed: true })` wraps `window.fetch` and `XMLHttpRequest.prototype.open` at startup before any RPC client initializes.
- **Verification Result:** Direct `fetch("https://bsc-dataseed.bnbchain.org/")` was intercepted -> `blocked = true` (`Nym Leak Guard blocked direct fetch request to routed host: https://bsc-dataseed.bnbchain.org/`).
- **CSP Enforcement:** `index.html` sets a strict `Content-Security-Policy` `connect-src` excluding all BNB Chain RPC endpoints from direct browser connections.

## 3. Real Flow Latency Comparison (Clearnet vs Nym Mixnet)

| Flow | Method | Target Host | Clearnet | Nym Mixnet | Overhead | Live Output |
| --- | --- | --- | ---: | ---: | ---: | --- |
| BSC Mainnet Head & Gas Oracle | `eth_blockNumber + eth_gasPrice` | `bsc-dataseed.bnbchain.org` | 583 ms | 7642 ms | +7059 ms | Block #140429771, Gas 0.050 Gwei |
| BSC Mainnet Wallet & BEP-20 USDT Read | `eth_getBalance + eth_call(balanceOf)` | `bsc-dataseed.bnbchain.org` | 117 ms | 4040 ms | +3923 ms | 0.000000 BNB, 0.0000 USDT |
| BSC Testnet Nonce & Gas Estimate | `eth_chainId + eth_getTransactionCount + eth_estimateGas` | `data-seed-prebsc-1-s1.bnbchain.org` | 406 ms | 14003 ms | +13597 ms | Chain 97, Nonce 0, GasEst 21000 |
| Source-IP Echo Verification | `GET /?format=json` | `api.ipify.org` | 334 ms | 6554 ms | +6220 ms | Clearnet 14.163.204.106 -> Mixnet 185.246.188.212 |

## 4. Complete Outbound Flow Classification

| Outbound Flow | Host | Transport | Carries User ID | Rationale |
| --- | --- | --- | --- | --- |
| BSC Mainnet JSON-RPC | `bsc-dataseed.bnbchain.org` | **MIXNET** | Yes | All head, balance, BEP-20 `eth_call`, nonce, gas, and `eth_sendRawTransaction` calls route via `@nymproject/mix-fetch`. |
| BSC Testnet JSON-RPC | `data-seed-prebsc-1-s1.bnbchain.org` | **MIXNET** | Yes | Chain ID 97 queries & raw broadcasts route via `@nymproject/mix-fetch`. |
| Mixnet Exit-IP Echo | `api.ipify.org` | **MIXNET** | No | Proves the exit IP seen by an echo service differs from clearnet IP. |
| Clearnet Baseline Echo | `api.ipify.org` (audit baseline) | **CLEARNET_EXCEPTION** | No | Triggered only on explicit user benchmark action to compare clearnet vs mixnet source IP; carries zero wallet metadata. |
| Nym Entry Gateway Bootstrap | `validator.nymtech.net` / `wss://<entry-gateway>` | **CLEARNET_EXCEPTION** | No | Required WebSocket tunnel bootstrap for `@nymproject/mix-tunnel`; entry node only sees Sphinx-encrypted packets. |
| Static Web App Origin | Self-hosted static origin | **CLEARNET_EXCEPTION** | No | Static HTML/JS/CSS/WASM delivery; zero analytics, zero third-party iframes. |
