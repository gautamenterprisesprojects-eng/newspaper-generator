# PageMint VPS source snapshot - 8 December 2026

This source snapshot comes from the live UI container newspaper_audit_fixes_20261207_v2
(port 3183). It includes src, public, scripts and the package/build configuration.

Production routes APIs to separate releases. VPS_SOURCE_MAP.json records their
versions. The complete API-service snapshots are retained in the local sync backup;
they are not merged into this application or included in this commit.

Three embedded API credential defaults were removed from this public Git export.
Configure the existing EDITORIAL_API_KEY, GAUTAM_NEWS_API_KEY,
NEWSWIRE_ENGLISH_API_KEY and/or NEWSWIRE_API_KEY environment variables as applicable.
No production environment files, databases, private keys or generated PDFs are included.

This credential-redacted Git export passed all 400 Sandbox tests and TypeScript checking.
Publishing this snapshot is a source-control operation. It does not deploy,
restart services, update VPS files or recreate the production routing locally.
