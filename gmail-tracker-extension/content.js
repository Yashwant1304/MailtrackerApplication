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
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  let apiBaseUrl = DEFAULT_API;

  function log(...args) {
    try {
      console.debug("[MailTracker]", ...args);
    } catch (error) {
      /* ignore */
    }
  }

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

  function isVisible(el) {
    if (!el) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    if (style && (style.display === "none" || style.visibility === "hidden")) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 || el.offsetParent !== null;
  }

  function findEditorIn(scope) {
    if (!scope || !scope.querySelectorAll) return null;
    const candidates = Array.from(
      scope.querySelectorAll(
        'div[contenteditable="true"], div[contenteditable=""], div[g_editable="true"], [role="textbox"][contenteditable="true"]'
      )
    ).filter((el) => {
      if (el.getAttribute("aria-disabled") === "true") return false;
      const label = (el.getAttribute("aria-label") || "").toLowerCase();
      // Exclude non-message editors such as search / chat / recipient fields.
      if (label.includes("search")) return false;
      return isVisible(el);
    });
    if (!candidates.length) return null;

    const labelled = candidates.find((el) => {
      const label = (el.getAttribute("aria-label") || "").toLowerCase();
      return label.includes("message body") || label === "body" || label.includes("message");
    });
    if (labelled) return labelled;

    candidates.sort((a, b) => {
      const area = (el) => {
        const r = el.getBoundingClientRect();
        return r.width * r.height || (el.innerText || "").length;
      };
      return area(b) - area(a);
    });
    return candidates[0];
  }

  function findComposeFromEditor(editor) {
    const dialog = editor.closest('div[role="dialog"]');
    if (dialog && findEditorIn(dialog)) return { dialog, editor };
    let el = editor.parentElement;
    for (let depth = 0; el && depth < 14; depth++, el = el.parentElement) {
      if (el.querySelector && el.querySelector('input[name="subject"], input[aria-label*="Subject" i], input.aoT')) {
        return { dialog: el, editor };
      }
    }
    return { dialog: dialog || editor.parentElement || document.body, editor };
  }

  function findComposeFromSendButton(button) {
    const dialog = button.closest('div[role="dialog"]');
    if (dialog) {
      const editor = findEditorIn(dialog);
      if (editor) return { dialog, editor };
    }
    let el = button.parentElement;
    for (let depth = 0; el && depth < 18; depth++, el = el.parentElement) {
      const editor = findEditorIn(el);
      if (editor) return { dialog: el, editor };
    }
    return null;
  }

  function cleanLabel(value) {
    return String(value || "")
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isSendButton(button) {
    if (!button) return false;
    if (button.disabled) return false;
    if (button.getAttribute("aria-disabled") === "true") return false;
    // Ignore the "Schedule send" split-button arrow and hidden menu items.
    const labels = [
      button.getAttribute("data-tooltip"),
      button.getAttribute("aria-label"),
      button.getAttribute("title"),
      button.textContent
    ].map(cleanLabel).filter(Boolean);
    return labels.some((label) => /^send(\s*\([^)]*\))?$/i.test(label));
  }

  function extractRecipient(scope) {
    const pick = (value) => {
      if (!value) return null;
      const text = String(value).trim().replace(/^<|>$/g, "");
      if (EMAIL_PATTERN.test(text)) return text;
      const match = text.match(/[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]{2,}/);
      return match ? match[0] : null;
    };

    // Recipient chips in Gmail carry the address in an attribute or text.
    const attrSelectors = [
      "[email]",
      "[data-hovercard-id]",
      "[data-hovercard-email]",
      "[data-email]"
    ];
    for (const selector of attrSelectors) {
      for (const el of scope.querySelectorAll(selector)) {
        const attr =
          el.getAttribute("email") ||
          el.getAttribute("data-hovercard-id") ||
          el.getAttribute("data-hovercard-email") ||
          el.getAttribute("data-email");
        const found = pick(attr) || pick(el.textContent);
        if (found) return found;
      }
    }

    // To / recipient input fields (typed but not yet chipped).
    const recipientSelectors = [
      'input[name="to"]',
      'textarea[name="to"]',
      'input[aria-label*="To" i]',
      'input[aria-label*="recipient" i]',
      'textarea[aria-label*="recipient" i]',
      'input[aria-label*="Recipients" i]',
      'textarea[aria-label*="Recipients" i]'
    ];
    for (const selector of recipientSelectors) {
      for (const input of scope.querySelectorAll(selector)) {
        const found = pick(input.value);
        if (found) return found;
      }
    }

    // Any visible input/textarea holding an email address (e.g. tokenised To field).
    for (const input of scope.querySelectorAll("input, textarea")) {
      if (input.type === "hidden" || input.name === "subject") continue;
      const found = pick(input.value);
      if (found) return found;
    }
    return null;
  }

  function extractSubject(scope) {
    const selectors = [
      'input[name="subject"]',
      'input[aria-label="Subject"]',
      'input[aria-label*="Subject" i]',
      'input[placeholder*="Subject" i]',
      "input.aoT"
    ];
    for (const selector of selectors) {
      const input = scope.querySelector(selector);
      if (input && typeof input.value === "string" && input.value.trim()) {
        return input.value.trim();
      }
    }
    const anyInput = Array.from(scope.querySelectorAll("input")).find(
      (input) =>
        input.type !== "hidden" &&
        input.name !== "to" &&
        typeof input.value === "string" &&
        input.value.trim()
    );
    return (anyInput && anyInput.value.trim()) || "(no subject)";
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
    // Always identify Gmail web-page loads via Referer so the backend can
    // ignore the sender's own compose/sent view prefetching the pixel.
    img.setAttribute("referrerpolicy", "origin");

    // Prefer the editor's insert path so Gmail registers the change, then
    // fall back to direct DOM insertion.
    let inserted = false;
    try {
      editor.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      inserted = document.execCommand("insertHTML", false, img.outerHTML);
    } catch (error) {
      inserted = false;
    }

    if (!inserted || !editor.querySelector('img[' + TRACKED_IMG_ATTR + '="1"]')) {
      editor.appendChild(img);
    }

    // Let Gmail's draft/editor state observe the new node.
    try {
      editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertContent" }));
      editor.dispatchEvent(new Event("change", { bubbles: true }));
    } catch (error) {
      /* ignore */
    }

    log("Injected tracking pixel", { token });
    return token;
  }

  function handleSend(dialog, editor) {
    try {
      const recipient = extractRecipient(dialog);
      if (!recipient) {
        log("Send intercepted but no recipient could be read; skipping");
        return; // Gmail will not send without a recipient anyway.
      }

      const subject = extractSubject(dialog);
      const body = ((editor.innerText || "").trim() || "(sent from Gmail)").slice(0, MAX_BODY_LENGTH);
      const token = ensureTrackingPixel(editor);

      if (!token || recordedTokens.has(token)) return;
      recordedTokens.add(token);

      log("Recording Gmail-sent email", { recipient, subject, token });

      chrome.runtime
        .sendMessage({
          type: "RECORD_EMAIL",
          payload: { recipient, subject, body, trackingId: token }
        })
        .then((result) => {
          log("Record response", result);
        })
        .catch((error) => {
          log("Record failed", error && error.message ? error.message : String(error));
        });
    } catch (error) {
      /* Never block Gmail sending because tracking failed. */
      log("Tracking error", error && error.message ? error.message : String(error));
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
      if (!compose) {
        log("Send clicked but compose editor not found");
        return;
      }
      handleSend(compose.dialog, compose.editor);
    },
    true
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target;
      if (!target || typeof target.closest !== "function") return;
      const editor = target.closest(
        'div[contenteditable="true"], div[contenteditable=""], div[g_editable="true"], [role="textbox"][contenteditable="true"]'
      );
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

  log("content script ready");
})();
