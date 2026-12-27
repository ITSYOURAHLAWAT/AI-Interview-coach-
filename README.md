# AI Interview Coach

A responsive interview practice workspace built with Next.js, React, TypeScript, Gemini API, Drizzle and PostgreSQL. Guests can practice and keep local history. Signed-in users can save and resume interviews across devices.

## Start locally

Use Node.js 22 and npm from the project folder.

```powershell
npm install
npm run dev
```

If `.env.local` does not exist, create it with `Copy-Item .env.example .env.local` before starting. Preserve any existing local settings.

Open [http://localhost:3000](http://localhost:3000). Demo mode works without credentials and uses sample questions and deterministic feedback. Scores are practice estimates.

## Live AI

Create a key in [Google AI Studio](https://aistudio.google.com/apikey). Set `GEMINI_API_KEY` in `.env.local` to enable live generation and evaluation. Optionally set `GEMINI_MODEL` to a model available to your account that supports structured outputs. The default is `gemini-3.5-flash-lite`. Requests may incur charges. Restart the server after editing environment variables.

## Accounts and PostgreSQL

Provision a PostgreSQL database and set these values in `.env.local`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for the intended database |
| `BETTER_AUTH_SECRET` | Private random secret of at least 32 characters |
| `BETTER_AUTH_URL` | Exact application origin, such as `http://localhost:3000` |

Generate a secret locally with the command below and copy the result into your private environment file.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm run db:migrate
npm run dev
```

Use the Account button to register or sign in. Edit your preferred role, experience and career goals in the profile. Use the same origin in the browser and in `BETTER_AUTH_URL`, including the port. For deployment, use the HTTPS origin and a managed PostgreSQL connection with the provider's required TLS settings. Keep secrets out of source control and chat.

The checked-in migrations create the practice and Better Auth tables. Run `npm run db:generate` after schema changes, review the SQL, then run `npm run db:migrate` against the intended database. Back up existing databases before applying migrations. Account registration uses email and password. Email verification and password recovery are not configured.

## Practice and history

Choose a role, level, type, difficulty and question count. Submit each answer to see feedback, then review the final report. Signed-in sessions persist each answer and evaluation as you progress. Open Interview history to resume an unfinished session or review, repeat and delete completed sessions.

Guests retain completed sessions in browser localStorage. Guest history stays in that browser and is available again after signing out. It is not automatically imported into an account. A draft in sessionStorage supports refresh recovery on the same tab. Browser storage can be unavailable or cleared.

Analytics uses completed sessions to calculate progression, topic averages and trends, and practice recommendations. Recommendations based on fewer than three attempts are labeled as limited evidence. Technical and system design weights are accuracy 40%, clarity 25%, depth 20%, structure 15%. Behavioral and HR weights are relevance 30%, evidence 30%, structure 25%, clarity 15%. Older saved scores retain their original rubric version.

## Architecture

- `app/` contains the interface and route handlers.
- `lib/ai.ts` handles structured AI responses and demo fallback.
- `lib/domain.ts`, `lib/analytics.ts` and `lib/storage.ts` contain validation, scoring, analytics and guest storage.
- `lib/auth.ts` configures Better Auth. Account APIs scope database access to the signed-in user.
- `db/schema.ts`, `db/migrations/` and `db/practice.ts` contain the schema, migrations and transactional persistence.

The API includes profile, session, answer, results, analytics and recommendation routes. Session creation and evaluation use server-side questions for signed-in users.

## Verification

```powershell
npm run typecheck
npm test
npm run build
npm run smoke
npm run test:integration
```

Run the smoke and integration tests after building. The integration test uses an isolated in-memory PostgreSQL engine through PGlite and temporary ports 55439 and 3219. It exercises accounts, profiles, persistence, isolation, analytics and deletion. It does not replace testing against your deployed PostgreSQL service. Live Gemini requests require your own key.

Webpack is used for development and builds to avoid Windows junction permissions required by Turbopack in this workspace.

## Phase 3 practice

Open **Advanced practice** while signed in to upload a resume, save a job description or generate a learning plan from completed interviews. Plans include measurable daily goals and can be checked off or deleted. Resume formats are text-based PDF, DOCX and UTF-8 TXT, up to 4 MB and 20,000 extracted characters. PDFs are limited to 30 pages. Scanned PDFs require OCR before upload.

The original resume file is discarded after extraction. The extracted text and structured details are stored in PostgreSQL under the account. Local rules extract details without an API key. With explicit consent, Gemini can analyze the document. Selecting documents for live question generation requires separate consent. Deleting a source leaves previously generated interview questions intact.

In interview setup, choose saved sources, enable adaptive questions if desired, or choose Coding for explanation-based algorithm practice. Coding answers are reviewed as text and code is never executed. The next question can adapt to the preceding score. A manual follow-up uses the next question slot and is limited to two per session.

Signed-in users with live AI configured can record up to two minutes of audio, explicitly send it to Gemini for transcription, edit the transcript and submit it for evaluation. The original transcript and optional duration are stored with the answer. Raw audio is not stored by this application. Spoken questions can be generated with Gemini. Browser read-aloud is available in demo mode. Microphone access requires a secure browser context or localhost.

Use the results screen to load an advanced report with response highlights, recurring feedback, score progression and recommended topics. Demo mode provides rule-based plans and follow-ups. Live AI features require a configured Gemini key and may incur charges.

## Deployment and operations

1. Provision managed PostgreSQL and configure the environment variables from the accounts section. Set `BETTER_AUTH_URL` to the exact HTTPS origin.
2. Apply migrations with `npm run db:migrate` against the target database before deploying the new application. Back up the database first.
3. Run `npm run build` and deploy to Vercel or a Node.js host using `npm start`. Use a pooled connection URL and tune `DATABASE_POOL_MAX` for the host.
4. Monitor `/api/health` for application availability and `/api/ready` for database readiness. Set `LOG_REQUEST_METRICS=true` for JSON timing and status logs on account APIs. Configure your host's log collection and alerts.

Write requests use database-backed per-user rate limits. Live guest AI requests share a limit unless `TRUST_PROXY_HEADERS=true` is set. Enable that option only behind a trusted proxy that overwrites forwarded IP headers. Protect public deployments with host-level abuse controls and shared authentication rate limiting. Configure HTTPS, database backups and appropriate data retention for resumes and transcripts.

Transcription uses `GEMINI_MODEL`. Optional `GEMINI_TTS_MODEL` overrides the default speech model. The upload limits fit typical serverless request limits. Provider availability, real microphone capture and live AI calls require verification in the target environment.
