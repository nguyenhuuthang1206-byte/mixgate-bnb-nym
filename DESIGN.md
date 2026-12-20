# DESIGN.md — MixGate (Nym Mixnet RPC Gateway for BNB Chain)

## 1. Visual Direction & Context
- **Context:** Independent engineering tool (Context B — warm neutral precision, no corporate template, no neon/purple gradients, no glassmorphism).
- **Goal:** Let a hackathon judge verify in under 30 seconds that (1) real BNB Chain RPC traffic routes through the Nym mixnet, (2) clearnet IP and mixnet exit IP differ, (3) accidental direct clearnet requests are caught and blocked by the Leak Guard + CSP, and (4) 4 real BNB Chain flows have measured Clearnet vs Mixnet latency.

## 2. Locked Design Tokens (`:root`)
- **Canvas & Surfaces (90–95% neutral):**
  - `--bg-canvas`: `#F3F0EA`
  - `--bg-surface`: `#ECE9E2`
  - `--bg-elevated`: `#FAF8F4`
  - `--border-hairline`: `#D8D4CC`
  - `--border-strong`: `#B8B2A6`
- **Typography & Ink:**
  - `--ink-primary`: `#1F1E1D` (contrast vs `#F3F0EA` > 14:1, WCAG AAA)
  - `--ink-secondary`: `#6B665E` (contrast vs `#F3F0EA` > 5.0:1, WCAG AA)
  - `--font-sans`: `'Be Vietnam Pro', system-ui, -apple-system, sans-serif` (weights 400, 600)
  - `--font-mono`: `'JetBrains Mono', ui-monospace, monospace` (weights 400, 600, `tabular-nums`)
  - **Type Scale:** `12px · 14px · 16px · 20px · 25px · 31px · 39px`
- **Single Accent (<3% viewport):**
  - `--accent`: `#B5562F` (white text `#FAF8F4`, contrast 4.9:1)
  - `--accent-hover`: `#9B4624`
- **Semantic Status (always paired with explicit text label + icon):**
  - `--status-pass`: `#2A7349` (surface `#E6F2EB`)
  - `--status-warn`: `#8F5E12` (surface `#F7EFE0`)
  - `--status-fail`: `#C62828` (surface `#FBEAEA`)
- **Spacing Rhythm & Radius:**
  - Spacing: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px`
  - Border radius: `6px` (inputs, badges, buttons), `10px` (panels)
  - Max nesting depth: 2 card layers.

## 3. Layout & Information Hierarchy
- **Max width:** `1200px`, 12-column responsive CSS grid, left-aligned copy.
- **Conclusion-First Above the Fold (1440×900):**
  - Top bar: Brand mark (`MixGate`), Chain selector (`BSC Mainnet 56` / `BSC Testnet 97`), Live Mixnet Tunnel button + status pill.
  - Hero summary strip: 1 concise problem/solution statement + 4 verified live proof metrics (Clearnet IP vs Exit IP, Routed Flows, Leak Guard mode, Median Overhead).
- **4 Core Operational Panels:**
  1. **Live Nym Tunnel & IP Echo Proof** — real-time browser mixnet bring-up, IPR node ID, Clearnet vs Mixnet exit IP diff.
  2. **BNB Chain Private RPC Wallet & BEP-20 Inspector** — query any BSC address (BNB + BEP-20 USDT/WBNB + nonce + gas price) exclusively over `mixFetch`, plus Raw Signed Tx broadcaster.
  3. **Leak Guard & Outbound Flow Matrix** — live `window.fetch` / `XMLHttpRequest` leak-guard stress test (Fail-Closed vs Audit), CSP policy display, and complete Mixnet vs Clearnet Exception table.
  4. **4-Flow Latency Benchmark** — direct horizontal bar chart (`#B5562F` mixnet vs `#A9A59C` clearnet, direct labels on bars) + live re-run button + JSON/Markdown report export.

## 4. P0 → P3 Audit Gate
- **P0 (Release blockers):** Zero horizontal overflow at `1440px` and `390px`; zero console/runtime errors; all interactive buttons clickable; contrast ≥ 4.5:1.
- **P1 (Major):** Strictly locked palette (no neon/purple/glassmorphism); touch targets ≥ 44px mobile / ≥ 32px desktop; status colors always paired with text labels.
- **P2 (Layout):** Consistent 4/8/12/16/24/32 spacing rhythm; max 2 nested frames; aligned tabular numbers in tables.
- **P3 (Polish):** Concise engineer voice (no AI hype words); consistent decimal precision (ms as integers, BNB to 6 decimals); clean focus-visible outlines.
