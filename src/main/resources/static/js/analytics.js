/* analytics.js — honest analytics: computed from real API data, no invented opens. */
(function () {
  "use strict";

  var MT = window.MT;
  var range = 14;
  var emails = [];
  var lastSummary = null;
  var lastDaily = null;

  function dayKey(date) {
    return (
      date.getFullYear() +
      "-" +
      String(date.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(date.getDate()).padStart(2, "0")
    );
  }

  function series(days) {
    var out = [];
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(today);
      d.setDate(today.getDate() - i);
      out.push({ date: d, key: dayKey(d), count: 0 });
    }
    var index = {};
    out.forEach(function (entry) {
      index[entry.key] = entry;
    });
    emails.forEach(function (email) {
      var sent = MT.parseDate(email.sentAt);
      if (!sent) return;
      var key = dayKey(sent);
      if (index[key]) index[key].count += 1;
    });
    return out;
  }

  function statCard(opts) {
    return (
      '<div class="stat">' +
      '<div class="stat-top"><span class="stat-label">' + MT.escapeHtml(opts.label) + "</span>" +
      '<span class="stat-icon ' + (opts.tone || "") + '">' + MT.icon(opts.icon, 18) + "</span></div>" +
      '<div class="stat-value' + (opts.unavailable ? " is-unavailable" : "") + '">' + MT.escapeHtml(opts.value) + "</div>" +
      '<div class="stat-foot">' + (opts.foot || "") + "</div>" +
      "</div>"
    );
  }

  function renderStats(summary) {
    var sent = emails.filter(function (e) {
      return String(e.status || "").toUpperCase() === "SENT";
    }).length;

    var data = series(range);
    var total = data.reduce(function (sum, d) {
      return sum + d.count;
    }, 0);
    var avg = (total / range).toFixed(1);

    var busiest = data.reduce(function (best, d) {
      return d.count > best.count ? d : best;
    }, data[0]);

    var opened = summary && typeof summary.opened === "number" ? summary.opened : null;

    document.getElementById("analytics-stats").innerHTML = [
      statCard({ label: "Emails sent", icon: "send", value: String(sent), foot: "Last " + range + " days: " + total }),
      statCard({ label: "Average per day", icon: "calendar", value: avg, foot: "Across the selected range" }),
      statCard({
        label: "Busiest day",
        icon: "chart",
        value: busiest && busiest.count ? busiest.count + " email(s)" : "—",
        foot: busiest && busiest.count ? busiest.date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "No activity in range"
      }),
      statCard({
        label: "Open events",
        icon: "eye",
        tone: "is-amber",
        value: opened === null ? "—" : String(opened),
        unavailable: opened === null,
        foot: opened === null ? "Needs tracking API" : "Open detected, not read"
      })
    ].join("");
  }

  function renderDaily() {
    var host = document.getElementById("daily-chart");
    var data = series(range);
    var max = Math.max.apply(
      null,
      data.map(function (d) {
        return d.count;
      })
    );
    max = Math.max(max, 1);

    var width = 720;
    var height = 210;
    var padL = 30;
    var padR = 8;
    var padTop = 16;
    var baseY = height - 26;
    var chartH = baseY - padTop - 10;
    var slot = (width - padL - padR) / data.length;
    var barW = Math.max(4, Math.min(30, slot * 0.62));

    var grid = "";
    for (var g = 0; g <= 3; g++) {
      var value = Math.round((max / 3) * g);
      var y = baseY - (chartH / 3) * g;
      grid +=
        '<line class="grid-line" x1="' + padL + '" y1="' + y + '" x2="' + (width - padR) + '" y2="' + y + '"></line>' +
        '<text class="axis-label" x="' + (padL - 8) + '" y="' + (y + 3) + '" text-anchor="end">' + value + "</text>";
    }

    var labelEvery = data.length > 20 ? 5 : data.length > 10 ? 3 : 1;

    var bars = data
      .map(function (d, index) {
        var h = d.count === 0 ? 3 : Math.max(5, Math.round((d.count / max) * chartH));
        var x = padL + slot * index + (slot - barW) / 2;
        var y = baseY - h;
        var label =
          index % labelEvery === 0 || index === data.length - 1
            ? '<text class="axis-label" x="' + (x + barW / 2) + '" y="' + (height - 8) + '" text-anchor="middle">' +
              MT.escapeHtml(d.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })) +
              "</text>"
            : "";
        return (
          "<g>" +
          '<rect class="bar' + (index === data.length - 1 ? " is-today" : "") + '" x="' + x + '" y="' + y +
          '" width="' + barW + '" height="' + h + '" rx="3"><title>' +
          MT.escapeHtml(d.date.toLocaleDateString()) + ": " + d.count + " email(s)</title></rect>" +
          label +
          "</g>"
        );
      })
      .join("");

    host.innerHTML =
      '<div class="chart"><svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Daily email activity for the last ' + range + ' days">' +
      grid +
      bars +
      "</svg></div>" +
      '<div class="chart-legend"><span><i></i>Emails recorded per day</span></div>';
  }

  function renderStatus() {
    var host = document.getElementById("status-breakdown");
    if (!emails.length) {
      host.innerHTML = MT.emptyState("No data", "Status breakdown appears once the API returns emails.", "chart");
      return;
    }

    var counts = {};
    emails.forEach(function (email) {
      var key = String(email.status || "UNKNOWN").toUpperCase();
      counts[key] = (counts[key] || 0) + 1;
    });

    var total = emails.length;
    host.innerHTML = Object.keys(counts)
      .sort(function (a, b) {
        return counts[b] - counts[a];
      })
      .map(function (key) {
        var pct = Math.round((counts[key] / total) * 100);
        return (
          '<div style="margin-bottom:14px">' +
          '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
          '<span class="row" style="gap:8px">' + MT.badge(key) + "</span>" +
          '<span class="tiny muted">' + counts[key] + " · " + pct + "%</span>" +
          "</div>" +
          '<div style="height:8px;border-radius:999px;background:#eef2f7;overflow:hidden">' +
          '<div style="height:100%;width:' + pct + "%;border-radius:999px;background:var(--blue-500)\"></div>" +
          "</div></div>"
        );
      })
      .join("");
  }

  function renderOpens(summary, dailyActivity) {
    var host = document.getElementById("opens-trend");

    if (!summary || typeof summary.opened !== "number") {
      host.innerHTML =
        MT.emptyState(
          "Open tracking is not available yet",
          "The backend has no tracking ID or open-event API. This card will show a real trend once those endpoints exist.",
          "eye"
        ) +
        '<div class="alert is-info" style="margin-top:12px">' +
        MT.icon("info", 16) +
        '<div class="alert-body tiny">Trend data is intentionally left blank rather than filled with sample numbers.</div>' +
        "</div>";
      return;
    }

    if (!Array.isArray(dailyActivity) || !dailyActivity.length) {
      host.innerHTML = MT.emptyState("No open events in range", "The API returned no daily open data.", "eye");
      return;
    }

    host.innerHTML =
      '<div class="stack" style="gap:8px">' +
      dailyActivity
        .map(function (row) {
          return (
            '<div class="row" style="justify-content:space-between">' +
            "<span>" + MT.escapeHtml(row.date) + "</span>" +
            '<span class="badge is-opened no-dot">' + MT.escapeHtml(row.opens) + " open(s)</span></div>"
          );
        })
        .join("") +
      "</div>";
  }

  function refreshAll(summary, dailyActivity) {
    lastSummary = summary;
    lastDaily = dailyActivity;
    renderStats(summary);
    renderDaily();
    renderStatus();
    renderOpens(summary, dailyActivity);
  }

  function load() {
    var alertSlot = document.getElementById("alert-slot");
    alertSlot.innerHTML = "";

    var emailsRequest = MT.demo ? Promise.resolve(MT.demoData.emails) : MT.api.getEmails();
    var summaryRequest = MT.demo
      ? Promise.resolve({
          opened: Object.keys(MT.demoData.events).filter(function (id) {
            return MT.demoData.events[id].length > 0;
          }).length
        })
      : MT.api.getAnalyticsSummary().catch(function () {
          return null;
        });
    var dailyRequest = MT.demo
      ? Promise.resolve(null)
      : MT.api.getDailyActivity(range).catch(function () {
          return null;
        });

    Promise.all([emailsRequest, summaryRequest, dailyRequest])
      .then(function (results) {
        emails = results[0] || [];
        refreshAll(results[1], results[2]);
        MT.setConnection(MT.demo ? "warn" : "ok", MT.demo ? "Sample data" : "Connected");
      })
      .catch(function (error) {
        MT.setConnection("bad", "Offline");
        alertSlot.innerHTML = MT.errorState(error, "Reload");
        MT.bindRetry(alertSlot, load);
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-range]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll("[data-range]").forEach(function (other) {
          other.classList.toggle("is-active", other === chip);
        });
        range = Number(chip.getAttribute("data-range"));
        renderStats(lastSummary);
        renderDaily();
        renderOpens(lastSummary, lastDaily);
      });
    });

    load();
  });
})();
