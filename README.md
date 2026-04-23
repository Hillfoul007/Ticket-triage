# Support Ticket Triage

A full-stack app that takes support ticket text, classifies it by category and priority using local keyword-based NLP, and stores everything in SQLite. No external AI APIs.

---

## Running it

**With Docker (recommended):**
```bash
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001

**Without Docker:**
```bash
# Backend
cd backend
npm install
npm start

# Frontend — just open index.html in a browser, or:
npx serve frontend -l 3000
```

---

## How it works

The backend has a straightforward layered structure:

```
POST /api/tickets/analyze  →  Controller  →  Service  →  Analyzer  →  SQLite
GET  /api/tickets          →  Controller  →  Service  →  SQLite
```

- **Controller** — validates input, handles HTTP
- **Service** — orchestrates: calls the analyzer, generates a UUID, persists
- **Analyzer** — all the NLP logic (pure functions, no I/O)
- **Config** (`src/config/keywords.js`) — all keyword lists live here, nothing hardcoded in logic

The frontend is plain HTML/CSS/JS served through nginx which also proxies `/api` and `/health` to the backend.

---

## API

### `POST /api/tickets/analyze`

```json
{ "message": "Our production database is down, users can't login. We need help asap." }
```

Response (201):
```json
{
  "id": "...",
  "message": "...",
  "category": "Technical",
  "priority": "P0",
  "urgency": true,
  "urgencyKeywords": ["asap", "down"],
  "confidence": 0.85,
  "keywords": ["database", "login", "down", "asap"],
  "severitySignals": [{ "level": "critical", "signal": "production down" }],
  "isSecurityEscalation": false
}
```

### `GET /api/tickets?limit=50`

Returns recent tickets, latest first.

---

## Classification

Everything runs off keyword matching defined in `src/config/keywords.js`.

**Categories:** Billing, Technical, Account, Feature Request, Security, Other

Each category has a list of keywords. The category with the highest weighted match score wins (raw match count + a small ratio bonus to prefer categories with denser hits). Ties are broken by whichever score is higher numerically.

**Priority** is assigned like this:
```
Security category            → always P0 (custom rule, see below)
critical severity signals    → P0
urgent + high severity       → P0
high severity                → P1
urgent + medium severity     → P1
medium severity              → P2
urgent (no severity signal)  → P2
everything else              → P3
```

**Confidence** is based on how many keywords matched. One match → 0.5, two → 0.7, three → 0.8, four or more → 0.9, with small bumps for urgency and severity signals. The "Other" category caps at 0.3 since we're just guessing at that point.

---

## Custom Rule: Security Auto-Escalation

Any ticket that matches security keywords (breach, hack, vulnerability, unauthorized access, phishing, malware, data leak, etc.) gets:
- Category: **Security**
- Priority: **P0** — unconditionally, regardless of how the message is worded
- `isSecurityEscalation: true` in the response
- A warning banner in the UI

**Why:** The normal priority logic depends on the user's language — they need to say "urgent" or "production down" for high priority. But security issues should never rely on the user to escalate them. Someone writing "I think there might be a small vulnerability in the login page" won't use urgency language, but that's still a P0. The auto-escalation rule makes security classification independent of tone.

To test it, submit something like: *"We noticed unauthorized access to several user accounts and suspect a data leak."*

---

## Data model

```sql
CREATE TABLE tickets (
  id                     TEXT PRIMARY KEY,
  message                TEXT NOT NULL,
  category               TEXT NOT NULL,
  priority               TEXT NOT NULL,
  urgency                INTEGER NOT NULL DEFAULT 0,
  confidence             REAL NOT NULL DEFAULT 0,
  keywords               TEXT DEFAULT '[]',
  urgency_keywords       TEXT DEFAULT '[]',
  severity_signals       TEXT DEFAULT '[]',
  is_security_escalation INTEGER NOT NULL DEFAULT 0,
  created_at             DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

SQLite because it's zero-config, works perfectly in Docker with a named volume, and is more than enough for local use. WAL mode is on for better read performance under concurrent requests. Arrays are stored as JSON strings — SQLite handles this fine and avoids extra schema complexity.

IDs are UUIDs rather than auto-increment integers mostly because it's a cleaner habit — no sequential ID leakage, and it'd work fine if you ever needed to shard or replicate.

---

## Tests

```bash
cd backend
npm test
```

Tests cover category classification, urgency detection, priority logic (including the security custom rule), confidence scoring, and full integration through `analyze()`. Input validation edge cases (empty/null) are also covered.

---

## Project structure

```
├── docker-compose.yml
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── server.js
│   ├── src/
│   │   ├── analyzer/ticketAnalyzer.js
│   │   ├── config/keywords.js
│   │   ├── controllers/ticketController.js
│   │   ├── database/db.js
│   │   ├── routes/tickets.js
│   │   └── services/ticketService.js
│   └── tests/
│       └── analyzer.test.js
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── index.html
    ├── styles.css
    └── app.js
```

---

## Reflection

### What I'd do differently

The keyword matching approach is simple and fully explainable, but it's brittle in obvious ways. "My bill is killing me" doesn't match Billing. "Can't get in" doesn't match Account. A bag-of-words model trained on even a few hundred labeled tickets would be significantly better. Something like a local Naive Bayes classifier would have been feasible within the no-external-API constraint and not much harder to implement.

The confidence score is honestly just a proxy for "how many keywords matched" rather than a true probability. It's useful for flagging very low-confidence results (the "Other" bucket) but the absolute numbers don't mean much.

Multi-label classification would be useful too — a ticket about a billing error that's also a login issue currently just picks one. Right now the category with the most keyword matches wins, which works well enough but loses information.

### What works well

The config-driven approach makes the classification easy to tune. Adjusting keywords, adding categories, or changing severity signals doesn't require touching any logic code. That trade-off (less flexibility in the model, more flexibility in the rules) seems right for a support triage tool where someone non-technical might need to adjust what gets flagged.

The layered backend structure (controller → service → analyzer) makes testing straightforward — the analyzer has no I/O dependencies so tests run instantly and don't need a DB.

### Trade-offs I made

I kept the frontend as vanilla HTML/CSS/JS rather than using React or similar. The UI requirements here are simple enough that a framework would have been overhead without benefit, and the Docker image ends up tiny as a result. If the UI grew more complex (real-time updates, complex state, etc.) I'd reconsider.

SQLite over Postgres is the same logic — it's the right tool for a single-node local app. If this needed to run on multiple instances behind a load balancer, I'd switch to Postgres.

No authentication. The API is wide open. That's fine for the scope here but would obviously need to change in production.

### Things I'd add with more time

- Replace keyword matching with a local Naive Bayes or TF-IDF classifier
- Add search and filtering to the history table
- Ticket detail view (click a row to see full analysis breakdown)
- Pagination (currently just caps at 50/200 results)
- Structured logging with request IDs
- Integration tests hitting the actual HTTP endpoints (supertest)
