# MailTracker frontend

Static dashboard for the MailTracker Spring Boot API. Plain HTML, CSS and
JavaScript — no framework, no build step, no external CDN.

## Run it

Serve this folder over HTTP (do **not** open the files with `file://`, because
`fetch` and SVG `<use>` behave differently there):

```bash
# from the repository root
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Then open <http://127.0.0.1:5500/dashboard.html>.

The backend must be running on <http://localhost:8091> and must allow this
origin (see `mailtracker.cors.allowed-origins` in
`src/main/resources/application.properties`).

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Landing page explaining what an open event is (and is not) |
| `dashboard.html` | Overview stats, recent activity, last-7-days chart |
| `emails.html` | Search / filter / sort table + detail drawer with event history |
| `analytics.html` | Daily activity, status breakdown, open-event trend |
| `settings.html` | Backend URL, connection test, Gmail/tracking status |

## API usage

`js/api.js` is the only place that talks to the backend:

| Function | Endpoint | Status |
| --- | --- | --- |
| `getEmails()` | `GET /api/emails` | implemented |
| `getEmail(id)` | `GET /api/emails/{id}` | implemented |
| `saveEmail(body)` | `POST /api/emails` | implemented |
| `getAnalyticsSummary()` | `GET /api/analytics/summary` | not implemented (404 handled) |
| `getDailyActivity(days)` | `GET /api/analytics/daily?days=` | not implemented (404 handled) |
| `getEmailEvents(id)` | `GET /api/emails/{id}/events` | not implemented (404 handled) |
| `getSystemStatus()` | `GET /api/system/status` | not implemented (404 handled) |

The email fields are exactly the ones in `Email.java`: `id`, `recipient`,
`subject`, `body`, `sentAt`, `status`. Nothing is invented.

Optional endpoints are probed defensively. When they are missing the UI shows an
explicit "tracking not available" state instead of fabricated numbers.

## API base URL

Resolution order:

1. `localStorage["mt.apiBaseUrl"]` (set on the Settings page)
2. `window.MAILTRACKER_CONFIG.apiBaseUrl` (optional inline config)
3. `http://localhost:8091`

## Sample-data mode

Append `?demo=1` to any page to render clearly labelled sample records (yellow
banner). This is for reviewing the UI without a backend and never mixes with
live data.

## Notes

- `status: "SENT"` is the backend's own flag; it is not an SMTP delivery
  receipt, and the UI labels it as such.
- Open detection requires the Phase 6 tracking APIs plus a public HTTPS URL.
- No secrets, tokens or passwords exist anywhere in this folder.
