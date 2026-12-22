# MixGate — Network Privacy Threat Model

## 1. Outbound Flow Classification & Clearnet Exceptions

| Flow | Transport | Justification |
|---|---|---|
| BSC Mainnet Head & Gas (`eth_blockNumber`, `eth_gasPrice`) | **Nym Mixnet** (3-hop Sphinx) | Identity-adjacent timing & RPC telemetry shielded |
| BSC Wallet & BEP-20 Reads (`eth_getBalance`, `eth_call`) | **Nym Mixnet** | Prevents RPC operator from linking residential IP to portfolio |
| BSC Testnet Nonce, Gas & `eth_sendRawTransaction` | **Nym Mixnet** | Prevents linking residential IP to signed tx origin |
| Source-IP Echo (`api.ipify.org`) | **Dual (Clearnet baseline vs. Nym Mixnet)** | Explicit audit flow only to prove IP separation (`14.163.204.106` vs. `185.246.188.212`) |
| Nym Directory Bootstrap (`validator.nymtech.net`) | **Clearnet (bootstrap exception)** | Required to fetch Nym gateway/mixnode topology before Sphinx circuit bring-up; carries zero wallet or BSC data |

## 2. Attack Vectors & Mitigations

1. **Silent Clearnet Fallback / SDK Bypass:**
   - *Risk:* A library update or fallback path silently calls `window.fetch` directly to `bsc-dataseed.bnbchain.org`.
   - *Mitigation:* Dual defense-in-depth: (a) runtime **Leak Guard** (`src/core/leakGuard.ts`) wraps `window.fetch` and `XMLHttpRequest.prototype.open` and throws `LeakGuardError` in fail-closed mode; (b) `index.html` enforces a strict **Content Security Policy** whose `connect-src` excludes all BSC RPC hosts.
2. **Accidental Clearnet IP Publication On-Chain:**
   - *Risk:* Storing a full routing report verbatim on-chain would expose the auditor's residential clearnet IP permanently.
   - *Mitigation:* `MixGateAuditRegistry.sol` only stores `reportDigest` (SHA-256) and `exitIpHash` (hashed exit-node IP), never any clearnet IP.
3. **Weak / Partial Audit Claims:**
   - *Risk:* Anchoring an audit that only tested 1 flow or disabled Leak Guard.
   - *Mitigation:* On-chain invariants reject `verifiedFlowCount < 3` (`InsufficientFlowCoverage`) and `leakGuardEnforced == false` (`LeakGuardRequired`).

## 3. Known Limitations & Honest Scope

- **Exit-Node Visibility:** The Nym exit gateway / IPR sees HTTPS SNI/destination host (`bsc-dataseed.bnbchain.org`) and TLS-encrypted payload size, though it never learns the user's residential IP. End-to-end TLS protects JSON-RPC calldata from the exit node.
- **Latency Overhead:** 3-hop Sphinx mixing adds ~4–14 s per flow (measured live in `ROUTING_REPORT.md`), suitable for wallet privacy, governance, and treasury ops rather than HFT arbitrage.
- **BSC Testnet Deployment Status:** `MixGateAuditRegistry.sol` is deployed and verified (`exact_match` on Sourcify) on BSC Testnet (`chainId 97`) at [`0x939d734251ae9115F6f5a71Dd583dda54493Cfb5`](https://testnet.bscscan.com/address/0x939d734251ae9115F6f5a71Dd583dda54493Cfb5) (Block `#149,881,909`), with live on-chain E2E audit anchoring ([`0x493c3b...9e6d7`](https://testnet.bscscan.com/tx/0x493c3beab1eed9bed61f5777f915e3f4b1d2e286e98796238985ffbc31c9e6d7)) of the real 4-flow `routing-report.json` SHA-256 digest recorded in `deployments/bsc-testnet.json`.
