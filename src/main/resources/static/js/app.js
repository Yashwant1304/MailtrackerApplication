/* app.js — shared shell, icons, formatting helpers, demo data.
 * No build step, no framework: plain DOM APIs.
 */
(function () {
  "use strict";

  var MT = (window.MT = window.MT || {});

  /* ------------------------------------------------------------------ icons */

  var ICONS = {
    dashboard:
      '<rect x="3" y="3" width="7" height="9" rx="1.6"/><rect x="14" y="3" width="7" height="5" rx="1.6"/><rect x="14" y="12" width="7" height="9" rx="1.6"/><rect x="3" y="16" width="7" height="5" rx="1.6"/>',
    mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.2 6.2 8.8 6.3 8.8-6.3"/>',
    chart: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.96 4.6H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/>',
    alert:
      '<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    inbox:
      '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.5 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.5A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.5Z"/>',
    check: '<path d="m4.5 12.5 4.5 4.5L19.5 6.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 4.9"/><path d="M14 11a5 5 0 0 0-7.1 0l-2.4 2.4a5 5 0 0 0 7.1 7.1L13 19.1"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6.3 6.3 2.8 2.8M14.9 14.9l2.8 2.8M17.7 6.3l-2.8 2.8M9.1 14.9l-2.8 2.8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>'
  };

  MT.icon = function (name, size) {
    var s = size || 20;
    var body = ICONS[name] || ICONS.info;
    return (
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body +
      "</svg>"
    );
  };

  function hydrateIcons(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-icon]").forEach(function (node) {
      node.innerHTML = MT.icon(node.getAttribute("data-icon"), Number(node.getAttribute("data-icon-size")) || 20);
      node.removeAttribute("data-icon");
    });
  }
  MT.hydrateIcons = hydrateIcons;

  /* ------------------------------------------------------------------ utils */

  MT.escapeHtml = function (value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  function parseDate(value) {
    if (!value) return null;
    // Backend sends LocalDateTime without a zone; treat it as local time.
    var d = new Date(value);
    if (isNaN(d.getTime()) && typeof value === "string" && value.indexOf("T") > 0) {
      d = new Date(value.replace(" ", "T"));
    }
    return isNaN(d.getTime()) ? null : d;
  }
  MT.parseDate = parseDate;

  MT.formatDateTime = function (value) {
    var d = parseDate(value);
    if (!d) return "—";
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  MT.formatDate = function (value) {
    var d = parseDate(value);
    if (!d) return "—";
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
  };

  MT.formatTime = function (value) {
    var d = parseDate(value);
    if (!d) return "—";
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  };

  MT.relativeTime = function (value) {
    var d = parseDate(value);
    if (!d) return "—";
    var diff = Date.now() - d.getTime();
    var future = diff < 0;
    var s = Math.abs(diff) / 1000;
    var out;
    if (s < 60) out = "just now";
    else if (s < 3600) out = Math.floor(s / 60) + "m ago";
    else if (s < 86400) out = Math.floor(s / 3600) + "h ago";
    else if (s < 2592000) out = Math.floor(s / 86400) + "d ago";
    else return MT.formatDate(value);
    if (future) out = out.replace(" ago", " from now");
    return out;
  };

  MT.initials = function (email) {
    var value = String(email || "").trim();
    if (!value) return "?";
    var local = value.split("@")[0];
    var parts = local.split(/[._\-+]/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return local.slice(0, 2).toUpperCase();
  };

  MT.statusMeta = function (status) {
    var s = String(status || "").toUpperCase();
    if (s === "SENT" || s === "DELIVERED" || s === "OK") {
      return { label: s === "SENT" ? "Sent" : s.charAt(0) + s.slice(1).toLowerCase(), cls: "is-sent" };
    }
    if (s === "OPENED" || s === "OPEN") return { label: "Open detected", cls: "is-opened" };
    if (s === "FAILED" || s === "ERROR" || s === "BOUNCED") return { label: "Failed", cls: "is-failed" };
    if (s === "PENDING" || s === "QUEUED" || s === "SENDING") return { label: "Pending", cls: "is-pending" };
    return { label: status ? String(status) : "Unknown", cls: "is-muted" };
  };

  MT.badge = function (status) {
    var meta = MT.statusMeta(status);
    return '<span class="badge ' + meta.cls + '">' + MT.escapeHtml(meta.label) + "</span>";
  };

  /* ------------------------------------------------------------------ toast */

  MT.toast = function (message, type) {
    var stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    var el = document.createElement("div");
    el.className = "toast" + (type ? " is-" + type : "");
    el.innerHTML =
      MT.icon(type === "error" ? "alert" : type === "success" ? "check" : "info", 18) +
      "<div>" + MT.escapeHtml(message) + "</div>";
    stack.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transition = "opacity .2s ease";
      setTimeout(function () {
        el.remove();
      }, 220);
    }, 4200);
  };

  /* ------------------------------------------------------------------ demo mode */

  var params = new URLSearchParams(window.location.search);
  MT.demo = params.get("demo") === "1";
  MT.withDemo = function (url) {
    if (!MT.demo) return url;
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "demo=1";
  };

  function daysAgo(days, hour, minute) {
    var d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hour || 9, minute || 0, 0, 0);
    return d.toISOString();
  }

  MT.demoData = {
    emails: [
      { id: 114, recipient: "priya.sharma@acme.io", subject: "Q4 partnership proposal", body: "Hi Priya,\n\nAttaching the updated partnership proposal for Q4.\n\nHappy to walk through it on Thursday.\n\nBest,\nYash", sentAt: daysAgo(0, 10, 12), status: "SENT" },
      { id: 113, recipient: "daniel.lee@northwind.com", subject: "Invoice #1042 — payment received", body: "Hi Daniel,\n\nThanks for the quick payment. Invoice #1042 is now settled.\n\nRegards,\nYash", sentAt: daysAgo(0, 8, 41), status: "SENT" },
      { id: 112, recipient: "meera@brightlabs.dev", subject: "Follow-up: onboarding call", body: "Hi Meera,\n\nGreat speaking today. Here are the onboarding notes and next steps.\n\nBest,\nYash", sentAt: daysAgo(1, 16, 5), status: "SENT" },
      { id: 111, recipient: "ops@zenithlogistics.com", subject: "Shipping timeline update", body: "Team,\n\nThe revised shipping timeline is attached. Please confirm by Friday.\n\nThanks,\nYash", sentAt: daysAgo(2, 11, 30), status: "SENT" },
      { id: 110, recipient: "arjun.patel@finlytics.co", subject: "Access to the analytics workspace", body: "Hi Arjun,\n\nYour analytics workspace access is ready.\n\nCheers,\nYash", sentAt: daysAgo(2, 9, 15), status: "SENT" },
      { id: 109, recipient: "sara.khan@example.org", subject: "Weekly project digest", body: "Hi Sara,\n\nHere is this week's digest of project updates.\n\nRegards,\nYash", sentAt: daysAgo(3, 18, 20), status: "SENT" },
      { id: 108, recipient: "dev-team@solstice.app", subject: "Deployment window confirmation", body: "Team,\n\nConfirming the deployment window: Friday 22:00–23:00 IST.\n\nThanks,\nYash", sentAt: daysAgo(4, 14, 0), status: "SENT" },
      { id: 107, recipient: "contact@harborlaw.in", subject: "Contract review — final draft", body: "Hello,\n\nPlease find the final draft of the contract attached.\n\nRegards,\nYash", sentAt: daysAgo(5, 10, 45), status: "SENT" },
      { id: 106, recipient: "nisha@greenleafsupplies.com", subject: "Reorder confirmation", body: "Hi Nisha,\n\nYour reorder has been confirmed and will ship on Monday.\n\nBest,\nYash", sentAt: daysAgo(6, 12, 10), status: "SENT" },
      { id: 105, recipient: "ravi.menon@cloudpeak.io", subject: "Security review questionnaire", body: "Hi Ravi,\n\nResponses to the security questionnaire are attached.\n\nThanks,\nYash", sentAt: daysAgo(7, 9, 5), status: "SENT" },
      { id: 104, recipient: "tanya@studiofolk.in", subject: "Design handoff files", body: "Hi Tanya,\n\nHandoff files and the component library are linked below.\n\nCheers,\nYash", sentAt: daysAgo(8, 15, 35), status: "SENT" },
      { id: 103, recipient: "hello@placesofwork.com", subject: "Intro — MailTracker pilot", body: "Hello,\n\nWe're piloting MailTracker and would love your feedback.\n\nBest,\nYash", sentAt: daysAgo(9, 11, 50), status: "SENT" },
      { id: 102, recipient: "accounts@vireocapital.com", subject: "Statement of work v2", body: "Team,\n\nPlease find SOW v2 with the revised milestones.\n\nRegards,\nYash", sentAt: daysAgo(10, 13, 25), status: "FAILED" },
      { id: 101, recipient: "test@example.com", subject: "First Email", body: "Hello, this is my first email tracker project.", sentAt: daysAgo(11, 14, 17), status: "SENT" }
    ],
    events: {
      114: [ { openedAt: daysAgo(0, 11, 2), userAgent: "Chrome / Windows" }, { openedAt: daysAgo(0, 11, 40), userAgent: "Gmail Android" } ],
      113: [ { openedAt: daysAgo(0, 9, 3), userAgent: "Apple Mail / macOS" } ],
      112: [ { openedAt: daysAgo(1, 17, 12), userAgent: "Outlook / Windows" }, { openedAt: daysAgo(1, 18, 45), userAgent: "Outlook / Windows" }, { openedAt: daysAgo(0, 8, 20), userAgent: "Chrome / Windows" } ],
      111: [],
      110: [ { openedAt: daysAgo(2, 10, 1), userAgent: "Gmail Web" } ],
      109: [],
      108: [ { openedAt: daysAgo(4, 15, 22), userAgent: "Safari / iPhone" } ],
      107: [],
      106: [ { openedAt: daysAgo(6, 13, 2), userAgent: "Outlook / Windows" } ],
      105: [],
      104: [],
      103: [ { openedAt: daysAgo(9, 12, 15), userAgent: "Chrome / macOS" } ],
      102: [],
      101: []
    }
  };

  /* ------------------------------------------------------------------ shell */

  var NAV = [
    { page: "dashboard", href: "dashboard.html", label: "Overview", icon: "dashboard" },
    { page: "emails", href: "emails.html", label: "Email history", icon: "inbox" },
    { page: "analytics", href: "analytics.html", label: "Analytics", icon: "chart" },
    { page: "settings", href: "settings.html", label: "Settings", icon: "settings" }
  ];

  function navMarkup(activePage) {
    return NAV.map(function (item) {
      var active = item.page === activePage;
      return (
        '<a class="nav-item' + (active ? " is-active" : "") + '" href="' + MT.withDemo(item.href) + '"' +
        (active ? ' aria-current="page"' : "") + ">" +
        MT.icon(item.icon, 19) +
        "<span>" + item.label + "</span></a>"
      );
    }).join("");
  }

  function sidebarMarkup(activePage) {
    return (
      '<aside class="sidebar" id="app-sidebar">' +
      '<div class="brand">' +
      '<div class="brand-mark">' + MT.icon("send", 19) + "</div>" +
      '<div class="brand-text"><div class="brand-name">MailTracker</div><div class="brand-sub">Email insights</div></div>' +
      "</div>" +
      '<nav class="nav" aria-label="Main navigation">' +
      '<div class="nav-label">Workspace</div>' +
      navMarkup(activePage) +
      '<div class="nav-label">Resources</div>' +
      '<a class="nav-item" href="' + MT.withDemo("index.html") + '">' + MT.icon("shield", 19) + "<span>About tracking</span></a>" +
      "</nav>" +
      '<div class="sidebar-foot"><span class="version">v0.1 · local</span>' + MT.icon("shield", 14) + "</div>" +
      "</aside>"
    );
  }

  function topbarMarkup(title, subtitle) {
    return (
      '<button class="topbar-icon-btn" id="nav-toggle" type="button" aria-label="Toggle navigation" aria-expanded="false">' +
      MT.icon("menu", 20) +
      "</button>" +
      '<div class="page-heading">' +
      '<div class="page-title">' + MT.escapeHtml(title) + "</div>" +
      (subtitle ? '<div class="page-sub">' + MT.escapeHtml(subtitle) + "</div>" : "") +
      "</div>" +
      '<div class="topbar-actions">' +
      '<span class="pill" id="conn-pill" title="Backend connection"><span class="dot"></span><span class="pill-text">Checking…</span></span>' +
      "</div>"
    );
  }

  MT.setConnection = function (state, label) {
    var pill = document.getElementById("conn-pill");
    if (!pill) return;
    pill.className = "pill" + (state === "ok" ? " is-ok" : state === "bad" ? " is-bad" : state === "warn" ? " is-warn" : "");
    var text = pill.querySelector(".pill-text");
    if (text) text.textContent = label || (state === "ok" ? "Connected" : state === "bad" ? "Offline" : "Checking…");
    pill.title = "Backend: " + MT.api.getBaseUrl();
  };

  function renderShell() {
    var page = document.body.getAttribute("data-page") || "";
    var title = document.body.getAttribute("data-title") || "Dashboard";
    var subtitle = document.body.getAttribute("data-subtitle") || "";

    var sidebarHost = document.getElementById("sidebar");
    if (sidebarHost) sidebarHost.innerHTML = sidebarMarkup(page);

    var topbarHost = document.getElementById("topbar");
    if (topbarHost) {
      topbarHost.className = "topbar";
      topbarHost.innerHTML = topbarMarkup(title, subtitle);
    }

    var toggle = document.getElementById("nav-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var open = document.body.classList.toggle("nav-open");
        toggle.setAttribute("aria-expanded", String(open));
      });
    }
    document.addEventListener("click", function (event) {
      if (!document.body.classList.contains("nav-open")) return;
      var sidebar = document.getElementById("app-sidebar");
      if (sidebar && !sidebar.contains(event.target) && event.target !== toggle) {
        document.body.classList.remove("nav-open");
      }
    });

    var main = document.querySelector(".page");
    if (MT.demo && main) {
      var banner = document.createElement("div");
      banner.className = "demo-banner";
      banner.innerHTML =
        MT.icon("info", 16) +
        "<span>Sample data mode — these records are not from your backend. Remove <code>?demo=1</code> to use live API data.</span>";
      main.insertBefore(banner, main.firstChild);
    }

    hydrateIcons();
    MT.setConnection("checking", "Checking…");
  }
  MT.renderShell = renderShell;

  /* ------------------------------------------------------------------ states */

  MT.tableSkeleton = function (rows, cols) {
    var html = "";
    for (var r = 0; r < (rows || 5); r++) {
      html += '<div class="sk-row">';
      for (var c = 0; c < (cols || 4); c++) {
        html +=
          '<div class="skeleton sk-line" style="width:' +
          (c === 0 ? 22 : 12 + ((r + c) % 3) * 6) +
          "%;" + (c === 0 ? "flex:none;" : "") + '"></div>';
      }
      html += "</div>";
    }
    return html;
  };

  MT.emptyState = function (title, message, iconName) {
    return (
      '<div class="empty">' +
      '<div class="empty-icon">' + MT.icon(iconName || "inbox", 22) + "</div>" +
      "<h3>" + MT.escapeHtml(title) + "</h3>" +
      "<p>" + MT.escapeHtml(message) + "</p>" +
      "</div>"
    );
  };

  MT.errorState = function (error, retryLabel) {
    var isNetwork = error && error.network;
    var message = error && error.message ? error.message : "Something went wrong.";
    return (
      '<div class="alert is-error">' +
      MT.icon("alert", 18) +
      '<div class="alert-body"><strong>' + (isNetwork ? "Backend unreachable" : "Request failed") + "</strong><br>" +
      MT.escapeHtml(message) +
      (isNetwork ? "<br><span class=\"tiny\">Check that Spring Boot is running on " + MT.escapeHtml(MT.api.getBaseUrl()) + " and CORS is configured.</span>" : "") +
      "</div>" +
      '<div class="alert-actions"><button class="btn btn-sm" type="button" data-retry>' +
      MT.icon("refresh", 15) +
      (retryLabel || "Retry") +
      "</button></div>" +
      "</div>"
    );
  };

  MT.bindRetry = function (root, handler) {
    var buttons = (root || document).querySelectorAll("[data-retry]");
    buttons.forEach(function (button) {
      button.addEventListener("click", handler);
    });
  };

  MT.copyToClipboard = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () {
        MT.toast("Copied to clipboard", "success");
      });
    }
    MT.toast("Clipboard is not available in this browser", "error");
    return Promise.resolve();
  };

  /* ------------------------------------------------------------------ boot */

  document.addEventListener("DOMContentLoaded", function () {
    renderShell();
  });
})();
