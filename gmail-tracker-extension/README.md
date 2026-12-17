# MailTracker — Gmail Chrome extension (Manifest V3)

Popup UI that sends email through the user's own Gmail account with explicit
OAuth consent, then records the message in the MailTracker backend.

## What it does

- Shows the backend connection status and recent tracked emails.
- Composes and sends email through the Gmail API (`gmail.send` only).
- Records each sent message with `POST /api/emails`.
- Displays open events, the first detected open and the event count when the
  backend exposes `GET /api/emails/{id}/events` (Phase 6). Until then it says
  "Tracking history unavailable" — it never fabricates data.
- Links to the web dashboard.

## Install (unpacked)

1. Open `chrome://extensions`, enable **Developer mode**.
2. **Load unpacked** → select this folder.
3. Copy the generated **extension ID**.
4. In Google Cloud Console:
   - Create/select a project and enable the **Gmail API**.
   - Configure the OAuth consent screen (External, add yourself as a test user).
   - Create credentials → **OAuth client ID** → **Chrome extension**, and paste
     the extension ID from step 3.
5. Put the client ID into `manifest.json`:

   ```json
   "oauth2": {
     "client_id": "<your-id>.apps.googleusercontent.com",
     "scopes": ["https://www.googleapis.com/auth/gmail.send"]
   }
   ```

6. Reload the extension, open the popup, click **Connect Gmail**.

The dashboard defaults to <http://localhost:5500/dashboard.html>; change it in
`popup.js` (`state.dashboardUrl`) or extend the config form.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Remember the backend URL locally |
| `identity` | Chrome-managed OAuth token for Gmail |
| `host_permissions: localhost:8091` | Call the MailTracker API |
| `host_permissions: gmail.googleapis.com` | Send through the Gmail API |

No `mail.google.com` content script is registered. `content.js` is deliberately
inert: the extension does not read mailbox content and does not bypass Gmail
security. If you change the backend URL to another host, add that host to
`host_permissions` or Chrome will block the request.

## Sending flow

1. Popup validates recipient, subject and body.
2. `background.js` fetches the OAuth token (non-interactive) and posts a MIME
   message to `gmail/v1/users/me/messages/send`.
3. On success the popup calls `POST /api/emails` so the message appears in the
   dashboard.
4. If Gmail succeeds but the backend fails, the popup says so explicitly — the
   email is not silently reported as tracked.

## Limits and privacy

- Open tracking is **not** attached yet. That requires the backend tracking ID,
  pixel endpoint and event table (Phase 6).
- An open event only means the tracking resource was requested; it is not proof
  the message was read.
- No Gmail password, app password, refresh token or client secret is stored in
  the extension. The access token is managed by Chrome.
- `gmail.send` is a sensitive scope: while the OAuth app is in "testing" mode,
  only listed test users can authorise it.
