# Ops Runbook and Reliability Playbook

This document outlines routine ops tasks, monitoring, recovery steps, and security posture for Crowdora.

1) Health/Status Endpoint
- Public Edge Function: /functions/v1/health
- Response includes: { ok, version, env.{deno_env, project_ref}, checks.{db.{reachable, latency_ms}}, time }
- Usage: curl -i https://uzpcizqamedncddsluqo.functions.supabase.co/functions/v1/health
- Expected: HTTP 200, ok=true. Alert if ok=false or latency_ms > 2000ms consistently.

2) Monitoring & Alerts
- Sentry (frontend + functions):
  - Frontend initialized via src/sentry.ts (DSN from localStorage or meta).
  - Edge functions initialize Sentry when SENTRY_DSN is set.
- Recommended Sentry alerts (configure in Sentry UI):
  - Edge Functions Error Spike: if events > 5/min for any function tag:function.name, trigger Pager.
  - Frontend Error Rate: if events > 50/5min for release or env=production, notify Slack.
  - Long Transactions: p95 transaction.duration > 2s for function operations.

3) Backups, PITR, and Restore Drills
- Ensure Point-in-Time Recovery is enabled (Supabase > Database > Backups). Keep 7-30 days retention per plan.
- Monthly full snapshot. Quarterly restore drill:
  - Create a temporary project or a separate branch instance.
  - Restore to a timestamp from PITR.
  - Run smoke tests: auth login, dashboard, rewards CRUD.
  - Document duration and steps; update this runbook with findings.

4) Recovery / Rollback Steps
- Frontend:
  - Use Lovable’s version history or GitHub to revert to last known good commit.
  - CI will build and run tests; deploy after green.
- Edge Functions:
  - Revert function code in repo, merge, and allow Lovable to redeploy.
  - Validate via /qa page and health endpoint.
- Database:
  - Minor: revert migrations by applying corrective migration (never edit in place).
  - Major incident: perform PITR to a safe timestamp, then replay required changes.

5) Realtime & Performance
- Critical indexes added (see migrations) for chat_messages, engagement_events, rewards, reward_redemptions, analytics tables.
- Realtime filtered by stream_id where possible to reduce noise.

6) Supabase Auth Security Posture
- Action items (via Supabase Dashboard):
  - Authentication > Email/Password: Enable Leaked Password Protection.
  - Authentication > Templates/Policies: Reduce OTP expiry (e.g., 5–10 minutes).
  - Authentication > URL Configuration: Set Site URL and Redirect URLs for current preview/prod domains to avoid redirect issues.

7) Incident Response Checklist
- Acknowledge alert; gather Sentry event IDs and function logs.
- Check health endpoint and database status (Supabase Status page).
- Decide: Hotfix vs. rollback. Communicate status.
- Post-incident: RCA, add test/monitoring, update runbook.

Links
- Health: https://uzpcizqamedncddsluqo.functions.supabase.co/functions/v1/health
- QA Page: /qa
