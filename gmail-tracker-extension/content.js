/* content.js — intentionally inert.
 *
 * This file is NOT registered in manifest.json, so Chrome never injects it into
 * Gmail. MailTracker asks for no access to mailbox content, and the popup is
 * enough to compose and send a tracked email.
 *
 * If you later want an in-page "Track with MailTracker" control, add a
 * content_scripts entry for https://mail.google.com/* and keep that script
 * limited to the compose surface. Until then this file documents the decision
 * and stays dormant.
 */

(() => {
  if (typeof window === "undefined" || !window.chrome || !chrome.runtime) return;

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === "MAILTRACKER_PING") {
      sendResponse({ ok: true, injected: true });
    }
    return false;
  });
})();
