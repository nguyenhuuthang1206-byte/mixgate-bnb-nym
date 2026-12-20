import { OUTBOUND_FLOW_REGISTRY } from './config';

export interface FlowBenchmarkRow {
  id: string;
  label: string;
  rpcMethod: string;
  host: string;
  clearnetMs: number;
  mixnetMs: number;
  overheadMs: number;
  sampleOutput: string;
  verified: boolean;
}

export interface RoutingReportData {
  generatedAt: string;
  tunnelBringUpMs: number;
  nymSdkVersion: string;
  exitGatewayInfo: string;
  clearnetIp: string;
  mixnetExitIp: string;
  ipDiffVerified: boolean;
  leakGuardTest: {
    mode: 'FAIL_CLOSED';
    attemptedHost: string;
    blocked: boolean;
    errorMessage: string;
  };
  flows: FlowBenchmarkRow[];
}

export function formatRoutingReportMarkdown(report: RoutingReportData): string {
  const flowLines = report.flows
    .map(
      (f) =>
        `| ${f.label} | \`${f.rpcMethod}\` | \`${f.host}\` | ${f.clearnetMs} ms | ${f.mixnetMs} ms | +${f.overheadMs} ms | ${f.sampleOutput} |`
    )
    .join('\n');

  const registryLines = OUTBOUND_FLOW_REGISTRY.map(
    (entry) =>
      `| ${entry.flow} | \`${entry.host}\` | **${entry.transport}** | ${entry.carriesUserIdentity ? 'Yes' : 'No'} | ${entry.rationale} |`
  ).join('\n');

  return `# MixGate — Nym Mixnet Routing & Verification Report

Generated: \`${report.generatedAt}\`  
SDK: \`${report.nymSdkVersion}\`  
Tunnel Bring-up: \`${report.tunnelBringUpMs} ms\`  
Exit IPR / Gateway: \`${report.exitGatewayInfo}\`

## 1. Source-IP Echo Comparison

| Path | Echo Service | Observed Source IP | Result |
| --- | --- | --- | --- |
| Direct Clearnet (baseline) | \`https://api.ipify.org?format=json\` | \`${report.clearnetIp}\` | Baseline host IP |
| Nym Mixnet (\`mixFetch\`) | \`https://api.ipify.org?format=json\` | \`${report.mixnetExitIp}\` | **${report.ipDiffVerified ? 'VERIFIED DIFFERENT EXIT IP' : 'MISMATCH'}** |

## 2. Accidental Routing Bypass Prevention (Leak Guard + CSP)

- **Runtime Guard:** \`installLeakGuard({ failClosed: true })\` wraps \`window.fetch\` and \`XMLHttpRequest.prototype.open\` at application startup.
- **Verification Test:** Attempted direct clearnet \`fetch("https://${report.leakGuardTest.attemptedHost}/")\` while Fail-Closed mode is active.
- **Outcome:** \`blocked = ${report.leakGuardTest.blocked}\` — \`${report.leakGuardTest.errorMessage}\`
- **Browser Enforcement:** Production HTML sets a strict \`Content-Security-Policy\` \`connect-src\` excluding all BNB Chain RPC endpoints so accidental direct browser fetches fail at the browser network layer.

## 3. Real Flow Latency Comparison (Clearnet vs Nym Mixnet)

| Flow | Method | Target Host | Clearnet | Nym Mixnet | Overhead | Live Verification Output |
| --- | --- | --- | ---: | ---: | ---: | --- |
${flowLines}

## 4. Complete Outbound Flow Classification (Mixnet vs Clearnet Exceptions)

| Outbound Flow | Host | Transport | Carries User ID | Justification |
| --- | --- | --- | --- | --- |
${registryLines}
`;
}
