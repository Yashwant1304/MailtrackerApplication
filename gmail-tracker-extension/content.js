/* content.js — runs on mail.google.com.
 *
 * Tracks emails sent from Gmail's own compose window:
 *   1. When the user clicks Send (or presses Ctrl/Cmd+Enter), before Gmail
 *      serialises the message, a 1x1 tracking image is appended to the body.
 *   2. The email metadata + token are posted to the MailTracker backend through
 *      background.js so the pixel can later record open events.
 *
 * No mailbox content is read except the compose window that is being sent.
 */

(() => {
  if (typeof window === "undefined" || !window.chrome || !chrome.runtime) return;

  const DEFAULT_API = "https://mailtrackerapplication-production.up.railway.app";
  const TRACKED_IMG_ATTR = "data-mt-tracker";
  const MAX_BODY_LENGTH = 20000;
  const recordedTokens = new Set();

  let apiBaseUrl = DEFAULT_API;

  chrome.storage.local.get(["apiBaseUrl"]).then((stored) => {
    if (stored && stored.apiBaseUrl) {
      apiBaseUrl = String(stored.apiBaseUrl).replace(/\/+$/, "");
    }
  }).catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.apiBaseUrl && changes.apiBaseUrl.newValue) {
      apiBaseUrl = String(changes.apiBaseUrl.newValue).replace(/\/+$/, "");
    }
  });

  function newToken() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID().replace(/-/g, "");
    }
    let token = "";
    const bytes = new Uint8Array(16);
    (window.crypto || {}).getRandomValues
      ? window.crypto.getRandomValues(bytes)
      : bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 256)));
    bytes.forEach((b) => (token += b.toString(16).padStart(2, "0")));
    return token;
  }

  function pixelUrl(token) {
    return apiBaseUrl + "/api/track/open/" + encodeURIComponent(token) + ".png";
  }

  /* ------------------------------------------------------------- DOM helpers */

  function findEditorIn(scope) {
    if (!scope || !scope.querySelectorAll) return null;
    const candidates = Array.from(
      scope.querySelectorAll('div[contenteditable="true"], div[g_editable="true"]')
    ).filter((el) => {
      if (el.getAttribute("aria-disabled") === "true") return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 || rect.height > 0 || el.offsetParent !== null;
    });
    if (!candidates.length) return null;

    const labelled = candidates.find((el) => {
      const label = (el.getAttribute("aria-label") || "").toLowerCase();
      return label.includes("message body") || label === "body";
    });
    if (labelled) return labelled;

    candidates.sort((a, b) => {
      const area = (el) => {
        const r = el.getBoundingClientRect();
        return r.width * r.height || el.innerText.length;
      };
      return area(b) - area(a);
    });
    return candidates[0];
  }

  function findComposeFromEditor(editor) {
    const dialog = editor.closest('div[role="dialog"]');
    if (dialog) return { dialog, editor };
    let el = editor.parentElement;
    for (let depth = 0; el && depth < 12; depth++, el = el.parentElement) {
      if (el.querySelector && el.querySelector('input[name="subject"], input[aria-label="Subject"]')) {
        return { dialog: el, editor };
      }
    }
    return { dialog: editor.parentElement || document.body, editor };
  }

  function findComposeFromSendButton(button) {
    const dialog = button.closest('div[role="dialog"]');
    if (dialog) {
      const editor = findEditorIn(dialog);
      if (editor) return { dialog, editor };
    }
    let el = button.parentElement;
    for (let depth = 0; el && depth < 15; depth++, el = el.parentElement) {
      const editor = findEditorIn(el);
      if (editor) return { dialog: el, editor };
    }
    return null;
  }

  function isSendButton(button) {
    if (!button || button.disabled) return false;
    const label =
      button.getAttribute("data-tooltip") ||
      button.getAttribute("aria-label") ||
      button.textContent ||
      "";
    const text = label.replace(/[\u200e\u200f\u202a-\u202e]/g, "").trim();
    return /^send(\s|\(|$)/i.test(text);
  }

  function extractRecipient(scope) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const pick = (value) => {
      if (!value) return null;
      const text = String(value).trim().replace(/^<|>$/g, "");
      return emailPattern.test(text) ? text : null;
    };

    // Recipient chips in Gmail carry the address in an attribute.
    const attrSelectors = ["[email]", "[data-hovercard-id]", "[data-hovercard-email]", "[data-email]"];
    for (const selector of attrSelectors) {
      for (const el of scope.querySelectorAll(selector)) {
        const attr =
          el.getAttribute("email") ||
          el.getAttribute("data-hovercard-id") ||
          el.getAttribute("data-hovercard-email") ||
          el.getAttribute("data-email");
        const found = pick(attr);
        if (found && found.includes("@")) return found;
      }
    }

    // Fallback: To/recipient input fields (typed but not yet chipped).
    for (const input of scope.querySelectorAll("input, textarea")) {
      const hint = (
        (input.getAttribute("aria-label") || "") + " " + (input.getAttribute("name") || "")
      ).toLowerCase();
      if (input.type === "hidden" && !hint.includes("to")) continue;
      const raw = (input.value || "").split(/[,\s;]+/).map(pick).find(Boolean);
      if (raw) return raw;
    }
    return null;
  }

  function extractSubject(scope) {
    const input =
      scope.querySelector('input[name="subject"]') ||
      scope.querySelector('input[aria-label="Subject"]') ||
      scope.querySelector('input[placeholder="Subject"]');
    const value = input && typeof input.value === "string" ? input.value.trim() : "";
    return value || "(no subject)";
  }

  function ensureTrackingPixel(editor) {
    const existing = editor.querySelector('img[' + TRACKED_IMG_ATTR + '="1"]');
    if (existing) {
      const token = existing.getAttribute("data-mt-token");
      if (token) return token;
    }

    const token = newToken();
    const img = document.createElement("img");
    img.setAttribute(TRACKED_IMG_ATTR, "1");
    img.setAttribute("data-mt-token", token);
    img.setAttribute("src", pixelUrl(token));
    img.setAttribute("width", "1");
    img.setAttribute("height", "1");
    img.setAttribute("alt", "");
    img.setAttribute("style", "width:1px;height:1px;border:0;opacity:0;");
    editor.appendChild(img);
    return token;
  }

  function handleSend(dialog, editor) {
    try {
      const recipient = extractRecipient(dialog);
      if (!recipient) return; // Gmail will not send without a recipient anyway.

      const subject = extractSubject(dialog);
      const body = ((editor.innerText || "").trim() || "(sent from Gmail)").slice(0, MAX_BODY_LENGTH);
      const token = ensureTrackingPixel(editor);

      if (!token || recordedTokens.has(token)) return;
      recordedTokens.add(token);

      chrome.runtime
        .sendMessage({
          type: "RECORD_EMAIL",
          payload: { recipient, subject, body, trackingId: token }
        })
        .catch(() => {});
    } catch (error) {
      /* Never block Gmail sending because tracking failed. */
    }
  }

  /* ------------------------------------------------------------- listeners */

  // Capture phase: our handler runs before Gmail's own Send handler and
  // synchronously inserts the pixel into the compose body.
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const button = target.closest('[role="button"], button');
      if (!button || !isSendButton(button)) return;
      const compose = findComposeFromSendButton(button);
      if (compose) handleSend(compose.dialog, compose.editor);
    },
    true
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const editor = target.closest('div[contenteditable="true"], div[g_editable="true"]');
      if (!editor) return;
      const compose = findComposeFromEditor(editor);
      handleSend(compose.dialog, compose.editor);
    },
    true
  );

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === "MAILTRACKER_PING") {
      sendResponse({ ok: true, injected: true });
    }
    return false;
  });
})();
