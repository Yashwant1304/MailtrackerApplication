/* popup.js — popup controller. Talks to the backend directly (host_permissions
 * cover the deployed backend and localhost) and delegates Gmail sending to
 * background.js.
 */

const DEFAULT_API = "https://mailtrackerapplication-production.up.railway.app";
const KNOWN_HOST_PERMISSIONS = [
  "https://mailtrackerapplication-production.up.railway.app/*",
  "http://localhost:8091/*",
  "http://127.0.0.1:8091/*"
];

const state = {
  apiBaseUrl: DEFAULT_API,
  emails: [],
  events: {},
  authOk: false,
  busy: false
};

const $ = (id) => document.getElementById(id);

function dashboardUrl() {
  return state.apiBaseUrl + "/dashboard.html";
}

function historyUrl() {
  return state.apiBaseUrl + "/emails.html";
}

function applyLinks() {
  $("dashboard-link").href = dashboardUrl();
  $("history-link").href = historyUrl();
}

/* ------------------------------------------------------------------ config */

async function loadConfig() {
  const stored = await chrome.storage.local.get(["apiBaseUrl"]);
  state.apiBaseUrl = (stored.apiBaseUrl || DEFAULT_API).replace(/\/+$/, "");
  $("base-url-label").textContent = state.apiBaseUrl;
  $("base-url-input").value = state.apiBaseUrl;
  applyLinks();
}

async function ensureHostPermission(value) {
  const url = new URL(value);
  const pattern = url.origin + "/*";
  if (KNOWN_HOST_PERMISSIONS.includes(pattern)) return true;
  const already = await chrome.permissions.contains({ origins: [pattern] }).catch(() => false);
  if (already) return true;
  return chrome.permissions.request({ origins: [pattern] }).catch(() => false);
}

async function saveConfig() {
  const value = $("base-url-input").value.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(value)) {
    toast("Base URL must start with http:// or https://", "error");
    return;
  }
  let permissionOk = false;
  try {
    permissionOk = await ensureHostPermission(value);
  } catch (error) {
    permissionOk = false;
  }
  if (!permissionOk) {
    toast("Chrome permission for that backend URL was not granted", "error");
    return;
  }
  state.apiBaseUrl = value;
  await chrome.storage.local.set({ apiBaseUrl: value });
  $("base-url-label").textContent = value;
  applyLinks();
  $("config-form").hidden = true;
  toast("Backend URL saved", "ok");
  await checkConnection();
  await loadEmails();
}

/* ------------------------------------------------------------------ api */

class ApiFailure extends Error {
  constructor(message, status, network) {
    super(message);
    this.status = status || 0;
    this.network = !!network;
  }
}

async function api(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let response;
  try {
    response = await fetch(state.apiBaseUrl + path, {
      method: options.method || "GET",
      headers: options.body ? { "Content-Type": "application/json" } : {},
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });
  } catch (error) {
    throw new ApiFailure("Cannot reach " + state.apiBaseUrl, 0, true);
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (error) {
      if (response.ok) throw new ApiFailure("Invalid JSON from backend", response.status);
    }
  }
  if (!response.ok) {
    throw new ApiFailure((data && data.message) || "HTTP " + response.status, response.status);
  }
  return data;
}

/* ------------------------------------------------------------------ ui */

function setPill(stateName, label) {
  const pill = $("conn-pill");
  pill.className = "pill " + (stateName || "");
  pill.querySelector(".pill-text").textContent = label;
}

function toast(message, kind) {
  const el = $("toast");
  el.textContent = message;
  el.className = "toast " + (kind || "");
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    el.hidden = true;
  }, 4000);
}

function initials(email) {
  const local = String(email || "").split("@")[0] || "?";
  const parts = local.split(/[._\-+]/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : local.slice(0, 2)).toUpperCase();
}

function relative(iso) {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return "";
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return minutes + "m";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + "h";
  return Math.floor(hours / 24) + "d";
}

function statusClass(status) {
  const s = String(status || "").toUpperCase();
  if (s === "SENT" || s === "RECORDED") return "sent";
  if (s === "FAILED" || s === "ERROR") return "failed";
  if (s === "PENDING") return "pending";
  return "";
}

function statusLabel(status) {
  const s = String(status || "").toUpperCase();
  if (s === "SENT") return "Sent";
  if (s === "RECORDED") return "Tracked";
  if (s === "FAILED") return "Failed";
  if (s === "PENDING") return "Pending";
  return status || "Unknown";
}

/* ------------------------------------------------------------------ data */

async function checkConnection() {
  setPill("", "Checking…");
  try {
    const emails = await api("/api/emails");
    const count = Array.isArray(emails) ? emails.length : 0;
    setPill("ok", "Connected · " + count);
    return true;
  } catch (error) {
    setPill("bad", error.network ? "Offline" : "Error");
    return false;
  }
}

async function loadEmails() {
  const list = $("email-list");
  list.innerHTML = '<div class="list-empty">Loading…</div>';

  try {
    const emails = await api("/api/emails");
    state.emails = (Array.isArray(emails) ? emails : []).sort(
      (a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0)
    );
    await loadEvents();
    renderEmails();
  } catch (error) {
    list.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "list-empty";
    empty.textContent = error.network
      ? "Backend unreachable. Check that it is running on " + state.apiBaseUrl + "."
      : error.message;
    list.appendChild(empty);
  }
}

async function loadEvents() {
  const recent = state.emails.slice(0, 6);
  const results = await Promise.all(
    recent.map((email) =>
      api("/api/emails/" + encodeURIComponent(email.id) + "/events")
        .then((data) => (Array.isArray(data) ? data : []))
        .catch(() => null)
    )
  );
  state.events = {};
  recent.forEach((email, index) => {
    state.events[email.id] = results[index];
  });
}

function renderEmails() {
  const list = $("email-list");
  list.innerHTML = "";

  if (!state.emails.length) {
    const empty = document.createElement("div");
    empty.className = "list-empty";
    empty.textContent = "No emails recorded yet. Send one below to get started.";
    list.appendChild(empty);
    return;
  }

  state.emails.slice(0, 6).forEach((email) => {
    const events = state.events[email.id];
    const row = document.createElement("div");
    row.className = "email-row";
    row.title = "Open in dashboard";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = initials(email.recipient);

    const main = document.createElement("div");
    main.className = "email-main";

    const to = document.createElement("div");
    to.className = "email-to";
    to.textContent = email.recipient || "(no recipient)";

    const subject = document.createElement("div");
    subject.className = "email-subject";
    subject.textContent = email.subject || "(no subject)";

    const meta = document.createElement("div");
    meta.className = "email-meta";

    const badge = document.createElement("span");
    badge.className = "badge " + statusClass(email.status);
    badge.textContent = statusLabel(email.status);

    const when = document.createElement("span");
    when.className = "email-when";
    when.textContent = relative(email.sentAt);

    meta.append(badge, when);

    if (Array.isArray(events) && events.length) {
      const opens = document.createElement("div");
      opens.className = "opens";
      const first = events
        .map((e) => new Date(e.openedAt))
        .filter((d) => !isNaN(d.getTime()))
        .sort((a, b) => a - b)[0];
      opens.textContent =
        "Open detected · " + events.length + " open" + (events.length === 1 ? "" : "s") +
        (first ? " · first " + first.toLocaleDateString() : "");
      main.append(to, subject, opens);
    } else if (events === null) {
      const noTrack = document.createElement("div");
      noTrack.className = "email-subject";
      noTrack.textContent = "Tracking history unavailable";
      main.append(to, subject, noTrack);
    } else if (Array.isArray(events)) {
      const notYet = document.createElement("div");
      notYet.className = "email-subject";
      notYet.textContent = "No open detected yet";
      main.append(to, subject, notYet);
    } else {
      main.append(to, subject);
    }

    row.append(avatar, main, meta);
    row.addEventListener("click", () => {
      chrome.tabs.create({ url: historyUrl() });
    });
    list.appendChild(row);
  });
}

/* ------------------------------------------------------------------ auth */

function setAuthUi(ok) {
  state.authOk = ok;
  $("auth-card").hidden = ok;
  $("send-btn").disabled = !ok || state.busy;
}

async function detectAuth() {
  try {
    const token = await chrome.identity.getAuthToken({ interactive: false });
    setAuthUi(!!token);
  } catch (error) {
    setAuthUi(false);
  }
}

async function connectGmail() {
  try {
    const token = await chrome.identity.getAuthToken({ interactive: true });
    if (!token) throw new Error("No token returned");
    setAuthUi(true);
    toast("Gmail connected", "ok");
  } catch (error) {
    toast("Gmail authorisation was cancelled or failed.", "error");
  }
}

async function signOut() {
  await chrome.runtime.sendMessage({ type: "SIGN_OUT" });
  setAuthUi(false);
  toast("Gmail disconnected", "ok");
}

/* ------------------------------------------------------------------ send */

function appendPlainNotice(body) {
  const notice =
    "\n\n—\nThis email was sent with MailTracker. A small tracking image reports when the message is opened.";
  return body.trimEnd() + notice;
}

function newTrackingId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID().replace(/-/g, "");
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendEmail(event) {
  event.preventDefault();
  if (state.busy) return;

  const to = $("to").value.trim();
  const subject = $("subject").value.trim();
  const body = $("body").value.trim();
  const status = $("send-status");

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(to)) {
    status.className = "status error";
    status.textContent = "Enter a valid recipient address.";
    $("to").focus();
    return;
  }
  if (!subject) {
    status.className = "status error";
    status.textContent = "Subject is required.";
    $("subject").focus();
    return;
  }
  if (!body) {
    status.className = "status error";
    status.textContent = "Message body is required.";
    $("body").focus();
    return;
  }

  state.busy = true;
  $("send-btn").disabled = true;
  status.className = "status";
  status.textContent = "Sending through Gmail…";

  const trackingId = newTrackingId();
  const trackingPixelUrl =
    state.apiBaseUrl + "/api/track/open/" + encodeURIComponent(trackingId) + ".png";

  try {
    const result = await chrome.runtime.sendMessage({
      type: "SEND_GMAIL",
      payload: {
        to,
        subject,
        body: appendPlainNotice(body),
        trackingPixelUrl
      }
    });

    if (!result || !result.ok) {
      if (result && result.code === "AUTH") {
        setAuthUi(false);
        status.className = "status error";
        status.textContent = "Gmail is not connected. Authorise it above, then retry.";
      } else {
        status.className = "status error";
        status.textContent = (result && result.error) || "Gmail rejected the message.";
      }
      return;
    }

    status.textContent = "Sent. Recording it in MailTracker…";

    try {
      await api("/api/emails", {
        method: "POST",
        body: { recipient: to, subject, body, trackingId }
      });
      status.className = "status ok";
      status.textContent =
        "Sent and tracked. \"Open detected\" will appear once the recipient loads the email.";
      toast("Email sent", "ok");
      $("compose").reset();
      await loadEmails();
      await checkConnection();
    } catch (recordError) {
      status.className = "status error";
      status.textContent =
        "Email was sent, but MailTracker could not record it (" + recordError.message + ").";
    }
  } catch (error) {
    status.className = "status error";
    status.textContent = error.message || "Unexpected error while sending.";
  } finally {
    state.busy = false;
    $("send-btn").disabled = !state.authOk;
  }
}

/* ------------------------------------------------------------------ boot */

async function init() {
  await loadConfig();
  await checkConnection();
  await detectAuth();
  await loadEmails();

  $("compose").addEventListener("submit", sendEmail);
  $("connect-btn").addEventListener("click", connectGmail);
  $("signout-btn").addEventListener("click", signOut);
  $("refresh-btn").addEventListener("click", async () => {
    await checkConnection();
    await loadEmails();
  });
  $("config-toggle").addEventListener("click", () => {
    $("config-form").hidden = !$("config-form").hidden;
  });
  $("save-config").addEventListener("click", saveConfig);
  $("base-url-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveConfig();
    }
  });
}

init();
