/* background.js — MV3 service worker.
 * Owns Gmail OAuth tokens and the Gmail API call. The popup never talks to
 * Google directly and never sees an access token.
 */

const GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const DEFAULT_CONFIG = {
  apiBaseUrl: "http://localhost:8091",
  dashboardUrl: "http://localhost:5500/dashboard.html"
};

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(["apiBaseUrl", "dashboardUrl"]);
  const patch = {};
  if (!stored.apiBaseUrl) patch.apiBaseUrl = DEFAULT_CONFIG.apiBaseUrl;
  if (!stored.dashboardUrl) patch.dashboardUrl = DEFAULT_CONFIG.dashboardUrl;
  if (Object.keys(patch).length) await chrome.storage.local.set(patch);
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

function buildRawMessage({ to, subject, body }) {
  const mime = [
    "To: " + to,
    "Subject: " + encodeHeader(subject),
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(body))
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

  if (message.type === "SIGN_OUT") {
    signOut().then(sendResponse);
    return true;
  }

  return false;
});
