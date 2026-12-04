# AI-Powered Recruitment & Career Gap Analysis Platform — Web

Angular frontend for the platform. The Spring Boot backend and the planning documents are in
[RD-Innovation-Challenge](https://github.com/sanethfernando/RD-Innovation-Challenge).

- **Job applicants** upload a CV and a job description, see "What You Have" and "What You Haven't",
  and get a time-bound upskilling roadmap.
- **Recruiters** evaluate 2–10 CVs against one role, get a ranking and a recommendation with reasons,
  compare candidates, and explore a Skill Knowledge Graph.

## Status

| Part | State |
|---|---|
| Frontend screens (all 8) | Built, with automated tests against simulated responses |
| Backend API | Designed in `docs/BACKEND.md` of the backend repository; being implemented |
| End-to-end run with the real backend and AI model | Not yet verified |

## Setup

### Requirements

- Node.js 24 and npm 11 (the versions used in development)
- For real results, the backend: Java 21 and MySQL 8

### 1. Backend

Follow `docs/BACKEND.md` in the backend repository. In short:

1. Create the `recruitment` MySQL database and a user for it.
2. In the backend folder, create `.env` (never committed) with `DB_USER`, `DB_PASSWORD`,
   `LLM_CHAT_URL` (the company `gemma4:26b` chat endpoint) and, if required, `LLM_API_KEY`.
3. Start it on port 8080: `.\mvnw.cmd spring-boot:run`

### 2. Frontend

```bash
git clone https://github.com/sanethfernando/rd-web.git
cd rd-web
npm install
npm start
```

Open http://localhost:4200. The development server forwards `/api` to `http://localhost:8080`
(`proxy.conf.json`), so no CORS setup is needed. The frontend holds no keys or endpoint addresses.

The header shows the AI status. Without a running backend the screens open, but uploads and results
show error messages.

### Tests and build

```bash
npm test -- --watch=false
npm run build
```

## Using the application

| Route | Screen |
|---|---|
| `/` | Choose a workspace |
| `/applicant` | 1. Upload CV and job description (PDF, DOCX or TXT up to 5 MB, or pasted text) |
| `/applicant/analysis/:id` | 2. Match score, "What You Have" / "What You Haven't" |
| `/applicant/analysis/:id/roadmap` | 3. Roadmap for 4 weeks, 3 months, 6 months or a custom time |
| `/recruiter` | Job description and 2–10 candidate CVs |
| `/recruiter/evaluations/:id` | Ranking and recommendation, comparison, knowledge graph |
| `/login`, `/register` | Optional account |
| `/forgot-password`, `/reset-password` | Password reset (the demo shows the link, as there is no email server) |
| `/history` | Past analyses and evaluations of the logged-in user |

**Accounts are optional.** Every workspace works for guests. Logged-in users also get "My history", which links
back to each result. The login token is kept in the browser and sent as `Authorization: Bearer` on `/api` calls.

## System architecture

```mermaid
flowchart LR
  U[Browser<br/>Angular app] -->|/api JSON| C[Spring Boot<br/>controllers]
  C --> S[Domain services<br/>parsing, scoring, graph]
  S --> DB[(MySQL)]
  S --> L[LLM service<br/>validation, retries, cache,<br/>circuit breaker]
  L -->|HTTPS| M[Company endpoint<br/>gemma4:26b]
  L -.on failure.-> F[Rule-based<br/>fallbacks]
```

Only the backend talks to the AI model. This part and the AI flow below describe the backend design.

### Frontend structure

```
src/app/
├── core/        API services, response types, error interceptor, state stores
├── shared/      file drop, job description input, stepper, fallback banner, match ring
├── applicant/   upload, gap-analysis, roadmap
├── recruiter/   setup, results (ranking, comparison and graph tabs)
└── landing/
```

Standalone Angular components with signals, RxJS for request chains, Bootstrap CSS with custom
styles, and `force-graph` for the knowledge graph.

## AI flow

```mermaid
flowchart TD
  A[Uploaded CV or JD] --> B[Backend extracts plain text]
  B --> C[AI: extract structured profile]
  C --> D{Which user?}
  D -->|Applicant| E[AI: gap analysis]
  E --> R[AI: roadmap content<br/>for time slots fixed in code]
  D -->|Recruiter| G[Rule score in code<br/>+ AI judgement]
  G --> H[Ranking and recommendation]
  H --> I[AI: skill relations and domains<br/>for the knowledge graph]
```

### One AI call

```mermaid
flowchart TD
  Q[Request] --> K{Cached?}
  K -->|yes| OK[Return, source = cache]
  K -->|no| M[Call gemma4:26b with a JSON schema]
  M --> V{Valid output?}
  V -->|yes| P[Check against the input data,<br/>cache, source = llm]
  V -->|no, attempts left| M
  V -->|no attempts left or endpoint down| F[Rule-based result,<br/>source = fallback]
```

### What the code decides, not the model

- **Final score:** `0.6 × rule score + 0.4 × AI score`. The rule score is
  `100 × (0.55 required coverage + 0.15 preferred coverage + 0.20 experience + 0.10 education)`.
- **Roadmap timing:** 1-week phases up to 6 weeks, 2-week phases up to 16 weeks, otherwise 4-week phases.
- **Graph structure:** the job, candidates and skills come from the extracted data; the model only
  suggests domains and relations between skills.

### Failure handling

| Failure | Behaviour |
|---|---|
| AI endpoint down, slow or returning bad output | Backend retries, then returns a rule-based result; the screen shows a warning banner and, where the request can be repeated, **Retry with AI** |
| Backend not running or slow | Clear error message; requests time out after 180 seconds |
| Wrong, empty or oversized file | Rejected in the browser before upload |
| One CV fails in a batch | Only that row fails, with **Retry**; the others continue |
| Broken graph data | Links to missing nodes are ignored; tooltip text is escaped |

## Security and privacy

- No keys, passwords or AI endpoint addresses are committed.
- Model and CV text is displayed as text, never as HTML.
- Use synthetic CVs for testing and demos.
- Passwords are only sent to the backend, which stores a salted hash. After login, only same-site return links are
  followed. The token is kept in `localStorage`, so it is exposed to any script injected into the page; the app
  renders no HTML from users or the model, which keeps that risk low for a demo.
