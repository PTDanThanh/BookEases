# BookEase 4-link study — starter patch

## Scope
These are NEW additive files, grounded in the supplied BookEase 2.zip. Do not replace existing authentication, TaskAttempt, research/server, participation-flow, register/page, or auth-form yet.

## Links
- link1: Group A, stage 1, V1, Set A
- link2: Group A, stage 2, V2, Set B
- link4: Group B, stage 1, V2, Set A
- link3: Group B, stage 2, V1, Set B

## IMPORTANT: not yet production-ready
1. Current session is per link, not tied to an individual. Four shared links CANNOT automatically pair two different accounts of the same person. Add a per-person pairing mechanism (e.g. invitation token shared across their two links) or collect a stable pseudonymous code, before within-subject analysis.
2. Link 2/3 are not yet blocked until the first stage is complete. Implement database-backed pairing + progression checks.
3. GET /study/[linkId] creates a session: link previews/prefetchers could trigger this. Change to a landing page + explicit POST to begin for production.
4. Current /register uses AuthForm/useTaskStudy and sessionStorage; it is NOT automatically connected to the cookie session. Integrate the study provider and server-derived assignment first; remove dropdown only then.
5. /api/research/tasks currently trusts client-supplied uiVersion/orderGroup/taskSet. Validate against cookie-backed study session before enabling real data collection.
6. /api/study/finish intentionally returns 501 until the server verifies task completion and SUS.
7. Existing auth cookie must be invalidated before the second registration, without deleting study cookie. Two registrations require two unique email addresses unless a separate test-email flow is implemented.
8. Cookie session does not itself replace legacy VERSION_KEY. Toast and research hooks need coordinated migration.
9. Require RESEARCH_ENABLED=true and a working MongoDB URI. Validate end-to-end locally before deployment.

## Installation
Copy new paths into your Next.js project root, preserving folders. Existing files remain unchanged.
