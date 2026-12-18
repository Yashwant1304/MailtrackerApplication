/* dashboard.js — Overview page. Uses GET /api/emails only. */
(function () {
  "use strict";

  var MT = window.MT;

  function statCard(opts) {
    return (
      '<div class="stat">' +
      '<div class="stat-top"><span class="stat-label">' + MT.escapeHtml(opts.label) + "</span>" +
      '<span class="stat-icon ' + (opts.tone || "") + '">' + MT.icon(opts.icon, 18) + "</span></div>" +
      '<div class="stat-value' + (opts.unavailable ? " is-unavailable" : "") + '">' +
      (opts.value === null || opts.value === undefined ? "—" : MT.escapeHtml(opts.value)) +
      (opts.unit ? '<span class="unit">' + MT.escapeHtml(opts.unit) + "</span>" : "") +
      "</div>" +
      '<div class="stat-foot">' + (opts.foot || "") + "</div>" +
      "</div>"
    );
  }

  function renderStats(emails, summary) {
    var total = emails.length;
    var sent = emails.filter(function (e) {
      return String(e.status || "").toUpperCase() === "SENT";
    }).length;

    var opened = null;
    var notOpened = null;
    var trackingNote = "Tracking API not available yet";

    if (summary && typeof summary.opened === "number") {
      opened = summary.opened;
      notOpened = typeof summary.notOpened === "number" ? summary.notOpened : Math.max(total - opened, 0);
      trackingNote = "Open detected · not guaranteed read";
    }

    var html = [
      statCard({ label: "Total emails", icon: "mail", value: total, foot: "All records returned by the API" }),
      statCard({ label: "Sent successfully", icon: "send", tone: "is-green", value: sent, foot: "Backend status = SENT" }),
      statCard({
        label: "Open detected",
        icon: "eye",
        tone: "is-amber",
        value: opened,
        foot: opened === null ? '<span class="badge is-muted no-dot">Tracking off</span>' : trackingNote
      }),
      statCard({
        label: "Not opened",
        icon: "clock",
        tone: "is-slate",
        value: notOpened,
        foot: notOpened === null ? "Needs open events" : "No event recorded yet"
      })
    ].join("");

    document.getElementById("stats").innerHTML = html;
  }

  function renderRecent(emails) {
    var host = document.getElementById("recent");
    var count = document.getElementById("recent-count");

    if (!emails.length) {
      host.innerHTML = MT.emptyState(
        "No emails yet",
        "Records will appear here as soon as the backend has emails saved.",
        "inbox"
      );
      if (count) count.textContent = "";
      return;
    }

    var sorted = emails.slice().sort(function (a, b) {
      return (MT.parseDate(b.sentAt) || 0) - (MT.parseDate(a.sentAt) || 0);
    });
    var recent = sorted.slice(0, 5);

    if (count) count.textContent = recent.length + " of " + emails.length;

    host.innerHTML =
      '<div class="activity">' +
      recent
        .map(function (email) {
          return (
            '<a class="activity-item" href="' + MT.withDemo("emails.html") + '" style="color:inherit;text-decoration:none">' +
            '<span class="avatar">' + MT.escapeHtml(MT.initials(email.recipient)) + "</span>" +
            '<div class="activity-main">' +
            '<div class="activity-to">' + MT.escapeHtml(email.recipient || "(no recipient)") + "</div>" +
            '<div class="activity-sub">' + MT.escapeHtml(email.subject || "(no subject)") + "</div>" +
            "</div>" +
            '<div class="activity-meta">' +
            MT.badge(email.status) +
            '<span class="activity-when" title="' + MT.escapeHtml(MT.formatDateTime(email.sentAt)) + '">' +
            MT.escapeHtml(MT.relativeTime(email.sentAt)) +
            "</span>" +
            "</div></a>"
          );
        })
        .join("") +
      "</div>";
  }

  function renderWeekChart(emails) {
    var host = document.getElementById("chart-7");
    var days = [];
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    for (var i = 6; i >= 0; i--) {
      var day = new Date(today);
      day.setDate(today.getDate() - i);
      days.push({ date: day, label: day.toLocaleDateString(undefined, { weekday: "short" }), count: 0 });
    }

    emails.forEach(function (email) {
      var sent = MT.parseDate(email.sentAt);
      if (!sent) return;
      sent.setHours(0, 0, 0, 0);
      days.forEach(function (entry) {
        if (entry.date.getTime() === sent.getTime()) entry.count += 1;
      });
    });

    var max = Math.max.apply(
      null,
      days.map(function (d) {
        return d.count;
      })
    );
    max = Math.max(max, 1);

    var width = 320;
    var height = 150;
    var padX = 8;
    var padTop = 18;
    var chartH = height - 34;
    var slot = (width - padX * 2) / days.length;
    var barW = Math.min(26, slot * 0.55);

    var bars = days
      .map(function (d, index) {
        var h = d.count === 0 ? 3 : Math.max(6, Math.round((d.count / max) * (chartH - padTop)));
        var x = padX + slot * index + (slot - barW) / 2;
        var y = height - 26 - h;
        return (
          '<g>' +
          '<rect class="bar' + (index === days.length - 1 ? " is-today" : "") + '" x="' + x + '" y="' + y + '" width="' + barW + '" height="' + h + '" rx="4">' +
          "<title>" + MT.escapeHtml(d.date.toLocaleDateString()) + ": " + d.count + " email(s)</title>" +
          "</rect>" +
          (d.count ? '<text class="value-label" x="' + (x + barW / 2) + '" y="' + (y - 5) + '" text-anchor="middle">' + d.count + "</text>" : "") +
          '<text class="axis-label" x="' + (x + barW / 2) + '" y="' + (height - 8) + '" text-anchor="middle">' + MT.escapeHtml(d.label) + "</text>" +
          "</g>"
        );
      })
      .join("");

    var total = days.reduce(function (sum, d) {
      return sum + d.count;
    }, 0);

    host.innerHTML =
      '<div class="chart"><svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Emails recorded per day over the last 7 days">' +
      bars +
      "</svg></div>" +
      '<div class="chart-legend"><span><i></i>' + total + " email(s) in the last 7 days</span></div>";
  }

  function load() {
    var alertSlot = document.getElementById("alert-slot");
    alertSlot.innerHTML = "";

    var request = MT.demo
      ? Promise.resolve(MT.demoData.emails)
      : MT.api.getEmails();

    var summaryRequest = MT.demo
      ? Promise.resolve({
          opened: Object.keys(MT.demoData.events).filter(function (id) {
            return MT.demoData.events[id].length > 0;
          }).length
        })
      : MT.api.getAnalyticsSummary().catch(function () {
          return null;
        });

    return Promise.all([request, summaryRequest])
      .then(function (results) {
        var emails = results[0] || [];
        var summary = results[1];
        renderStats(emails, summary);
        renderRecent(emails);
        renderWeekChart(emails);
        MT.setConnection(MT.demo ? "warn" : "ok", MT.demo ? "Sample data" : "Connected");
      })
      .catch(function (error) {
        MT.setConnection("bad", "Offline");
        alertSlot.innerHTML = MT.errorState(error, "Reload");
        MT.bindRetry(alertSlot, load);
        renderStats([], null);
        renderRecent([]);
        document.getElementById("chart-7").innerHTML = MT.emptyState(
          "No chart data",
          "The chart needs a successful response from GET /api/emails.",
          "chart"
        );
      });
  }

  document.addEventListener("DOMContentLoaded", load);
})();
