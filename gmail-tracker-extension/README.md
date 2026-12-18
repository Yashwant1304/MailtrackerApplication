# MailTracker — Gmail Chrome extension (Manifest V3)

Tells you when a recipient opens an email you send through Gmail. Email is
still sent by Gmail; the extension only adds a tiny tracking image and reports
open events to your MailTracker backend.

## What it does

- **Gmail web compose tracking** (`content.js` on `https://mail.google.com/*`):
  when you click Send (or press Ctrl/Cmd+Enter) in Gmail's own compose window,
  the extension appends a 1x1 transparent tracking image to the message body
  and records the email with `POST /api/emails`.
- **Popup composer**: sends a multipart HTML email through the Gmail API
  (`gmail.send` only) with the same tracking image embedded, then records it.
- **Open status**: the popup and the Email history page call
  `GET /api/emails/{id}/events` and show "Open detected" with the count/first
  open, or "No open detected yet".
- **Backend URL**: configure it from the popup (defaults to the deployed
  Railway backend). Custom origins trigger a Chrome host-permission prompt.

## How tracking works

1. The extension generates a random tracking ID and embeds
   `<img src="<backend>/api/track/open/<id>.png" width="1" height="1">`.
2. When the recipient's mail client loads remote images, the backend returns a
   transparent PNG and saves an `OPEN` event for the email.
3. The popup/history pages read those events.

> **Important:** the backend URL must be publicly reachable over HTTPS (for
> example your Railway URL). A `localhost` URL cannot be loaded by the
> recipient's mail client, so no open event would be recorded. The new tracking
> endpoints also need to be deployed to that backend first.

## Install (unpacked)

1. Open `chrome://extensions`, enable **Developer mode**.
2. **Load unpacked** → select this folder.
3. For the optional popup composer: copy the generated **extension ID**, then
   in Google Cloud Console create a **Chrome extension** OAuth client with that
   ID, enable the **Gmail API**, add yourself as a test user, and put the client
   ID into `manifest.json`:

   ```json
   "oauth2": {
     "client_id": "<your-id>.apps.googleusercontent.com",
     "scopes": ["https://www.googleapis.com/auth/gmail.send"]
   }
   ```

   Gmail web compose tracking works without this OAuth setup.
4. Reload the extension. To send from Gmail's compose window, just compose and
   send normally in Gmail — the extension adds the tracking image on send.
5. In the popup, confirm the **Backend** URL points to your public backend.

## Permissions and privacy

| Permission | Why |
| --- | --- |
| `storage` | Remember the backend URL locally |
| `identity` | Chrome-managed OAuth token for the optional popup composer |
| `host_permissions` (backend) | Call the MailTracker API |
| `host_permissions: gmail.googleapis.com` | Send through the Gmail API from the popup |
| content script on `mail.google.com` | Read the compose recipient/subject and insert the tracking image when you send |
| `optional_host_permissions` | Ask for access only if you point the extension at another backend host |

The Gmail content script only touches the compose window being sent; it does not
read your mailbox or other messages. No Gmail password or app password is
stored in the extension.

## Limits

- An open event means the tracking image was requested. It is **not proof the
  message was read**: Gmail/image proxies may prefetch or cache images, and
  recipients who block remote images will not trigger it.
- Opening your own copy of the message (e.g. in Sent) can also load the image
  and count as an open.
- Gmail's web compose DOM is not a stable public API; if Gmail changes its
  compose markup, the content script may need updating. The popup composer path
  is independent and keeps working.
- The plain-text notice/footer injected by the popup discloses that a tracking
  image is included.
