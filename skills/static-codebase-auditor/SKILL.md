---
name: static-codebase-auditor
description: Static tool-driven codebase audits for security, quality, and scanner findings. Use when Codex needs to run or interpret ZAP, Sonar, quality_check, or similar static-analysis reports; triage scanner findings; fix reported issues iteratively; or update the quality_check script and report contract.
---

# Static Codebase Auditor

Audit with static tools first. Do not substitute manual diff review for scanner output; use `dynamic-codebase-auditor` for reviewing uncommitted changes against coding rules.

## Workflow

1. Run `skills/static-codebase-auditor/scripts/quality_check.sh --all` when available.
2. If only one tool is relevant, run `--sonar` or `--zap`.
3. Read `reports/quality_check/latest/summary.json` first.
4. Read `reports/quality_check/latest/findings.jsonl` for actionable findings.
5. Open raw scanner artifacts only when a normalized finding lacks enough evidence.
6. Fix one related group of highest-severity findings.
7. Rerun the same command and report whether findings changed.

Read [quality-check-contract.md](references/quality-check-contract.md) only when creating or changing `quality_check`.

## Triage

- Sort by severity, exploitability, confidence, and affected surface.
- Prefer root-cause fixes over suppressions.
- Do not suppress findings unless the repo has an explicit allowlist/baseline process with owner, reason, and expiry.
- Treat scanner output as evidence, not truth. Verify false positives in code before discarding them.
- Keep fixes small. Delete or simplify code when that resolves the finding.

## Output

Report only:

- Command run.
- Highest-severity findings reviewed.
- Findings fixed or intentionally left.
- Files changed.
- Verification command and result.

Do not paste raw scanner logs.
