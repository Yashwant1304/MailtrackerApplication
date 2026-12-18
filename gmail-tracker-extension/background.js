/* background.js — MV3 service worker.
 * Owns Gmail OAuth tokens and the Gmail API call. The popup never talks to
 * Google directly and never sees an access token. Also relays backend writes
 * for the Gmail compose content script (avoids page CORS restrictions).
 */

const GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const DEFAULT_CONFIG = {
  apiBaseUrl: "https://mailtrackerapplication-production.up.railway.app"
};

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(["apiBaseUrl"]);
  if (!stored.apiBaseUrl) {
    await chrome.storage.local.set({ apiBaseUrl: DEFAULT_CONFIG.apiBaseUrl });
  }
});

/* ------------------------------------------------------------------ helpers */

function toBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function toBase64Url(bytes) {
  return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function utf8Base64(text) {
  return toBase64(new TextEncoder().encode(text));
}

function wrap76(base64) {
  return base64.replace(/(.{76})/g, "$1\r\n");
}

function encodeHeader(value) {
  // Keep plain ASCII headers readable; encode anything else as RFC 2047.
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return "=?UTF-8?B?" + utf8Base64(value) + "?=";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtmlBody(body, trackingPixelUrl) {
  const paragraphs = escapeHtml(body).replace(/\r?\n/g, "<br>\r\n");
  const pixel = trackingPixelUrl
    ? '<img src="' + escapeHtml(trackingPixelUrl) +
      '" width="1" height="1" alt="" style="width:1px;height:1px;border:0;opacity:0;">'
    : "";
  return (
    "<!doctype html><html><head><meta charset=\"UTF-8\"></head><body>" +
    "<div>" + paragraphs + "</div>" + pixel +
    "</body></html>"
  );
}

function buildRawMessage({ to, subject, body, trackingPixelUrl }) {
  const safeTo = String(to || "").replace(/[\r\n]+/g, " ").trim();
  const safeSubject = String(subject || "").replace(/[\r\n]+/g, " ").trim();
  const boundary = "mt_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const html = buildHtmlBody(body, trackingPixelUrl);

  const mime = [
    "To: " + safeTo,
    "Subject: " + encodeHeader(safeSubject),
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="' + boundary + '"',
    "",
    "--" + boundary,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(body)),
    "--" + boundary,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(html)),
    "--" + boundary + "--",
    ""
  ].join("\r\n");

  return toBase64Url(new TextEncoder().encode(mime));
}

async function getToken(interactive) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: !!interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(new Error(chrome.runtime.lastError ? chrome.runtime.lastError.message : "No token"));
      } else {
        resolve(token);
      }
    });
  });
}

async function getApiBaseUrl() {
  const stored = await chrome.storage.local.get(["apiBaseUrl"]);
  return String(stored.apiBaseUrl || DEFAULT_CONFIG.apiBaseUrl).replace(/\/+$/, "");
}

/* ------------------------------------------------------------------ actions */

async function sendGmail(message) {
  let token;
  try {
    token = await getToken(false);
  } catch (error) {
    return { ok: false, code: "AUTH", error: "Gmail account is not connected." };
  }

  const response = await fetch(GMAIL_SEND_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ raw: buildRawMessage(message) })
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      // Cached token rejected: drop it so the next attempt can re-authorise.
      chrome.identity.removeCachedAuthToken({ token });
      return { ok: false, code: "AUTH", error: "Gmail authorisation expired. Reconnect and retry." };
    }
    const detail = data && data.error && data.error.message ? data.error.message : "Gmail API error " + response.status;
    return { ok: false, code: "API", error: detail };
  }

  return { ok: true, id: data && data.id ? data.id : null, threadId: data && data.threadId ? data.threadId : null };
}

async function recordEmail(payload) {
  const baseUrl = await getApiBaseUrl();
  try {
    const response = await fetch(baseUrl + "/api/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: (data && data.message) || "MailTracker backend error " + response.status
      };
    }
    return { ok: true, email: data };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

async function signOut() {
  try {
    const token = await getToken(false);
    await new Promise((resolve) => chrome.identity.removeCachedAuthToken({ token }, resolve));
  } catch (error) {
    /* already signed out */
  }
  return { ok: true };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === "SEND_GMAIL") {
    sendGmail(message.payload || {})
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, code: "NETWORK", error: error.message }));
    return true; // async response
  }

  if (message.type === "RECORD_EMAIL") {
    recordEmail(message.payload || {})
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "SIGN_OUT") {
    signOut().then(sendResponse);
    return true;
  }

  return false;
});
