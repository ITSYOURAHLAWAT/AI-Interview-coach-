# Project status

## Current phase

The free practice pilot is implemented locally. New interviews contain three questions. Deployment awaits approval.

## Phase 3 features

- Account-scoped resume and job description storage, extraction and selection
- Adaptive questions and bounded manual follow-ups
- Voice recording, transcription, editable answers and spoken questions
- Explanation-based coding interviews
- Saved learning plans with measurable goals and progress tracking
- Advanced reports with score trends, recurring feedback and recommendations
- Request limits, readiness endpoint, security headers and optional structured request metrics
- Persistent daily interview allowances and a global daily Gemini call cap
- Server-issued guest interviews with temporary PostgreSQL storage

## Architecture and setup

Next.js route handlers use Drizzle and PostgreSQL. The Gemini integration handles live question generation, document analysis, speech and plans. Local rules support demo practice and plans. See README.md for environment variables, migrations and deployment instructions.

## Verification

Type checks, unit tests, a Webpack production build, HTTP smoke tests and isolated PostgreSQL-engine integration tests have passed. Tests cover free interview limits, mocked Gemini feedback and the global cap, PDF, DOCX and TXT extraction, source ownership, adaptive and follow-up sessions, reports and plans. Re-run the commands in README.md after changes.

## Limitations and next milestone

Live Gemini speech and AI calls, microphone capture, the target PostgreSQL service and deployment require environment-specific verification. Scanned PDFs need external OCR. Original resume files and raw audio are not retained. Completed guest history remains local, with temporary server-side interview storage. Email verification and password recovery are not configured.

The previous npm audit reported four moderate advisories through Drizzle Kit's esbuild tooling. The suggested automatic fix requires a breaking downgrade. Review compatible upstream updates and use host-level abuse controls before public release.
