// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title MixGateAuditRegistry
 * @notice Anchors verified Nym mixnet routing-report digests on BNB Smart Chain.
 *         Never stores residential/clearnet IPs on-chain; only records the SHA-256 report digest,
 *         hashed exit-node IP commitment, verified flow count (>= 3), and fail-closed Leak Guard flag.
 */
contract MixGateAuditRegistry {
    uint8 public constant MIN_VERIFIED_FLOWS = 3;

    struct RoutingAudit {
        address auditor;
        bytes32 reportDigest;
        bytes32 exitIpHash;
        uint8 verifiedFlowCount;
        uint32 avgMixnetLatencyMs;
        bool leakGuardEnforced;
        uint64 anchoredAt;
        bool revoked;
    }

    mapping(bytes32 => RoutingAudit) public audits;
    mapping(address => uint256) public auditorCount;

    event RoutingAuditAnchored(
        bytes32 indexed auditId,
        address indexed auditor,
        bytes32 reportDigest,
        bytes32 exitIpHash,
        uint8 verifiedFlowCount,
        uint32 avgMixnetLatencyMs,
        uint64 anchoredAt
    );

    event RoutingAuditRevoked(bytes32 indexed auditId, address indexed auditor, uint64 revokedAt);

    error InvalidAuditId();
    error InvalidReportDigest();
    error InvalidExitIpHash();
    error InsufficientFlowCoverage(uint8 provided, uint8 minimum);
    error LeakGuardRequired();
    error AuditAlreadyExists(bytes32 auditId);
    error AuditNotFound(bytes32 auditId);
    error AuditAlreadyRevoked(bytes32 auditId);
    error UnauthorizedAuditor(address caller, address expected);

    function anchorRoutingAudit(
        bytes32 auditId,
        bytes32 reportDigest,
        bytes32 exitIpHash,
        uint8 verifiedFlowCount,
        uint32 avgMixnetLatencyMs,
        bool leakGuardEnforced
    ) external {
        if (auditId == bytes32(0)) revert InvalidAuditId();
        if (reportDigest == bytes32(0)) revert InvalidReportDigest();
        if (exitIpHash == bytes32(0)) revert InvalidExitIpHash();
        if (verifiedFlowCount < MIN_VERIFIED_FLOWS) {
            revert InsufficientFlowCoverage(verifiedFlowCount, MIN_VERIFIED_FLOWS);
        }
        if (!leakGuardEnforced) revert LeakGuardRequired();
        if (audits[auditId].anchoredAt != 0) revert AuditAlreadyExists(auditId);

        uint64 ts = uint64(block.timestamp);
        audits[auditId] = RoutingAudit({
            auditor: msg.sender,
            reportDigest: reportDigest,
            exitIpHash: exitIpHash,
            verifiedFlowCount: verifiedFlowCount,
            avgMixnetLatencyMs: avgMixnetLatencyMs,
            leakGuardEnforced: true,
            anchoredAt: ts,
            revoked: false
        });

        unchecked {
            auditorCount[msg.sender] += 1;
        }

        emit RoutingAuditAnchored(
            auditId,
            msg.sender,
            reportDigest,
            exitIpHash,
            verifiedFlowCount,
            avgMixnetLatencyMs,
            ts
        );
    }

    function revokeAudit(bytes32 auditId) external {
        RoutingAudit storage a = audits[auditId];
        if (a.anchoredAt == 0) revert AuditNotFound(auditId);
        if (a.auditor != msg.sender) revert UnauthorizedAuditor(msg.sender, a.auditor);
        if (a.revoked) revert AuditAlreadyRevoked(auditId);
        a.revoked = true;
        emit RoutingAuditRevoked(auditId, msg.sender, uint64(block.timestamp));
    }

    function verifyReportDigest(bytes32 auditId, bytes32 expectedDigest) external view returns (bool) {
        RoutingAudit storage a = audits[auditId];
        if (a.anchoredAt == 0 || a.revoked) return false;
        return a.reportDigest == expectedDigest && a.leakGuardEnforced && a.verifiedFlowCount >= MIN_VERIFIED_FLOWS;
    }
}
