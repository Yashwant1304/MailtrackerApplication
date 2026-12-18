/* emails.js — Email history table, search/filter/sort/pagination, detail drawer. */
(function () {
  "use strict";

  var MT = window.MT;
  var PAGE_SIZE = 8;

  var state = {
    emails: [],
    events: {},
    query: "",
    status: "",
    sort: "newest",
    page: 1,
    loading: false
  };

  var els = {};

  function cacheEls() {
    els.rows = document.getElementById("email-rows");
    els.pagination = document.getElementById("pagination");
    els.search = document.getElementById("search-input");
    els.status = document.getElementById("status-filter");
    els.sort = document.getElementById("sort-order");
    els.refresh = document.getElementById("refresh-btn");
    els.alert = document.getElementById("alert-slot");
    els.backdrop = document.getElementById("drawer-backdrop");
    els.drawerBody = document.getElementById("drawer-body");
    els.drawerSub = document.getElementById("drawer-sub");
    els.drawerClose = document.getElementById("drawer-close");
  }

  function eventsFor(email) {
    if (MT.demo) {
      var list = MT.demoData.events[email.id];
      return Array.isArray(list) ? list : [];
    }
    if (!Object.prototype.hasOwnProperty.call(state.events, email.id)) return undefined;
    return state.events[email.id];
  }

  function trackingCell(email) {
    var events = eventsFor(email);
    if (events === undefined) {
      return '<span class="badge is-muted no-dot">Checking…</span>';
    }
    if (events === null) {
      return '<span class="badge is-muted no-dot" title="Tracking events could not be loaded">Tracking history unavailable</span>';
    }
    if (events.length === 0) {
      return '<span class="badge is-muted no-dot" title="No open event recorded yet">No open detected</span>';
    }
    return (
      '<span class="badge is-opened" title="' + events.length + " open event(s)\">Open detected · " + events.length + "</span>"
    );
  }

  function filtered() {
    var q = state.query.trim().toLowerCase();
    var list = state.emails.filter(function (email) {
      if (state.status && String(email.status || "").toUpperCase() !== state.status) return false;
      if (!q) return true;
      return [email.recipient, email.subject, email.body]
        .filter(Boolean)
        .some(function (value) {
          return String(value).toLowerCase().indexOf(q) !== -1;
        });
    });

    list.sort(function (a, b) {
      if (state.sort === "recipient") {
        return String(a.recipient || "").localeCompare(String(b.recipient || ""));
      }
      var da = MT.parseDate(a.sentAt);
      var db = MT.parseDate(b.sentAt);
      var diff = (da ? da.getTime() : 0) - (db ? db.getTime() : 0);
      return state.sort === "oldest" ? diff : -diff;
    });

    return list;
  }

  function renderTable() {
    if (state.loading) {
      els.rows.innerHTML =
        "<tr><td colspan=\"6\" style=\"padding:0\">" + MT.tableSkeleton(4, 5) + "</td></tr>";
      els.pagination.innerHTML = "";
      return;
    }

    var list = filtered();
    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    var start = (state.page - 1) * PAGE_SIZE;
    var pageItems = list.slice(start, start + PAGE_SIZE);

    if (!state.emails.length) {
      els.rows.innerHTML =
        '<tr><td colspan="6">' +
        MT.emptyState("No emails recorded", "Send or save an email through the backend and it will appear here.", "inbox") +
        "</td></tr>";
      els.pagination.innerHTML = "";
      return;
    }

    if (!list.length) {
      els.rows.innerHTML =
        '<tr><td colspan="6">' +
        MT.emptyState("No matches", "Try a different search term or clear the status filter.", "search") +
        "</td></tr>";
      els.pagination.innerHTML = '<span>0 results</span>';
      return;
    }

    els.rows.innerHTML = pageItems
      .map(function (email) {
        return (
          "<tr>" +
          '<td class="cell-nowrap">' +
          '<span class="cell-strong">' + MT.escapeHtml(email.recipient || "(no recipient)") + "</span>" +
          '<span class="cell-sub">ID ' + MT.escapeHtml(email.id) + "</span>" +
          "</td>" +
          '<td><span class="cell-strong" style="font-weight:500">' + MT.escapeHtml(email.subject || "(no subject)") + "</span>" +
          '<span class="cell-sub">' + MT.escapeHtml(String(email.body || "").slice(0, 70)) +
          (String(email.body || "").length > 70 ? "…" : "") + "</span></td>" +
          '<td class="cell-nowrap"><span>' + MT.escapeHtml(MT.formatDate(email.sentAt)) + "</span>" +
          '<span class="cell-sub">' + MT.escapeHtml(MT.formatTime(email.sentAt)) + "</span></td>" +
          '<td class="cell-nowrap">' + MT.badge(email.status) + "</td>" +
          '<td class="cell-nowrap">' + trackingCell(email) + "</td>" +
          '<td style="text-align:right"><button class="btn btn-sm btn-ghost" type="button" data-view="' +
          MT.escapeHtml(email.id) + '">View ' + MT.icon("arrow", 14) + "</button></td>" +
          "</tr>"
        );
      })
      .join("");

    var from = start + 1;
    var to = Math.min(start + PAGE_SIZE, list.length);
    els.pagination.innerHTML =
      "<span>Showing <strong>" + from + "–" + to + "</strong> of <strong>" + list.length + "</strong></span>" +
      '<span class="spacer"></span>' +
      '<button class="page-btn" type="button" data-page="prev"' + (state.page === 1 ? " disabled" : "") + ">Previous</button>" +
      '<span class="muted">Page ' + state.page + " of " + totalPages + "</span>" +
      '<button class="page-btn" type="button" data-page="next"' + (state.page === totalPages ? " disabled" : "") + ">Next</button>";

    els.pagination.querySelectorAll("[data-page]").forEach(function (button) {
      button.addEventListener("click", function () {
        var dir = button.getAttribute("data-page");
        state.page += dir === "next" ? 1 : -1;
        renderTable();
      });
    });

    els.rows.querySelectorAll("[data-view]").forEach(function (button) {
      button.addEventListener("click", function () {
        openDrawer(button.getAttribute("data-view"));
      });
    });
  }

  /* ------------------------------------------------------------- drawer */

  function detailMarkup(email, events) {
    var eventList = events || [];
    var earliest = eventList.length
      ? eventList
          .map(function (e) {
            return MT.parseDate(e.openedAt);
          })
          .filter(Boolean)
          .sort(function (a, b) {
            return a - b;
          })[0]
      : null;

    var trackingId = email.trackingId || null;

    var html =
      '<dl class="kv">' +
      "<dt>Recipient</dt><dd>" + MT.escapeHtml(email.recipient || "—") + "</dd>" +
      "<dt>Subject</dt><dd>" + MT.escapeHtml(email.subject || "(no subject)") + "</dd>" +
      "<dt>Sent at</dt><dd>" + MT.escapeHtml(MT.formatDateTime(email.sentAt)) + "</dd>" +
      "<dt>Delivery status</dt><dd>" + MT.badge(email.status) + "</dd>" +
      "<dt>Tracking ID</dt><dd>" +
      (trackingId
        ? '<span class="mono">' + MT.escapeHtml(trackingId) + "</span>"
        : '<span class="badge is-muted no-dot">Not assigned</span>') +
      "</dd>" +
      "<dt>First open</dt><dd>" +
      (earliest
        ? MT.escapeHtml(MT.formatDateTime(earliest))
        : events === null
        ? '<span class="badge is-muted no-dot">Tracking off</span>'
        : "No open detected") +
      "</dd>" +
      "<dt>Open events</dt><dd>" + (events === null ? "—" : String(eventList.length)) + "</dd>" +
      "</dl>" +
      '<div class="divider"></div>' +
      '<div class="subhead">Message body</div>' +
      '<div class="email-body-preview">' + MT.escapeHtml(email.body || "(empty body)") + "</div>" +
      '<div class="divider"></div>' +
      '<div class="subhead">Event history</div>';

    if (events === null) {
      html += MT.emptyState(
        "Tracking not available",
        "The backend has no open-event API yet. Once tracking is implemented, each detected open will be listed here.",
        "eye"
      );
    } else if (!eventList.length) {
      html += MT.emptyState("No open detected", "No tracking event has been recorded for this email.", "eye");
    } else {
      html +=
        '<div class="timeline">' +
        eventList
          .slice()
          .sort(function (a, b) {
            return (MT.parseDate(b.openedAt) || 0) - (MT.parseDate(a.openedAt) || 0);
          })
          .map(function (event) {
            return (
              '<div class="timeline-item">' +
              '<div class="timeline-title">Open detected</div>' +
              '<div class="timeline-meta">' + MT.escapeHtml(MT.formatDateTime(event.openedAt)) +
              (event.userAgent ? " · " + MT.escapeHtml(event.userAgent) : "") +
              "</div></div>"
            );
          })
          .join("") +
        "</div>";
    }

    html +=
      '<div class="alert is-info" style="margin-top:16px">' +
      MT.icon("info", 16) +
      '<div class="alert-body tiny">An open event means the tracking resource was requested. It is not proof that the message was read.</div>' +
      "</div>";

    return html;
  }

  function openDrawer(id) {
    var email =
      state.emails.filter(function (item) {
        return String(item.id) === String(id);
      })[0] || null;

    els.drawerSub.textContent = email ? email.recipient || "" : "";
    els.drawerBody.innerHTML = '<div class="skeleton sk-line" style="height:180px"></div>';
    els.backdrop.hidden = false;
    document.body.style.overflow = "hidden";

    function paint(model, events) {
      els.drawerBody.innerHTML = detailMarkup(model, events);
    }

    if (MT.demo) {
      paint(email, eventsFor(email));
      return;
    }


    var eventsPromise = MT.api
      .getEmailEvents(id)
      .then(function (data) {
        return Array.isArray(data) ? data : [];
      })
      .catch(function () {
        return null; // endpoint not implemented yet
      });

    Promise.all([MT.api.getEmail(id).catch(function () { return email; }), eventsPromise])
      .then(function (results) {
        paint(results[0] || email, results[1]);
      })
      .catch(function (error) {
        els.drawerBody.innerHTML = MT.errorState(error, "Retry");
        MT.bindRetry(els.drawerBody, function () {
          openDrawer(id);
        });
      });
  }

  function closeDrawer() {
    els.backdrop.hidden = true;
    document.body.style.overflow = "";
  }

  /* ------------------------------------------------------------- data */

  function load() {
    state.loading = true;
    renderTable();
    els.alert.innerHTML = "";

    var request = MT.demo ? Promise.resolve(MT.demoData.emails) : MT.api.getEmails();

    return request
      .then(function (emails) {
        state.emails = emails || [];
        state.events = {};
        state.loading = false;
        renderTable();
        MT.setConnection(MT.demo ? "warn" : "ok", MT.demo ? "Sample data" : "Connected");
        if (!MT.demo && state.emails.length) {
          var current = state.emails;
          Promise.all(
            current.map(function (email) {
              return MT.api
                .getEmailEvents(email.id)
                .then(function (data) {
                  return [email.id, Array.isArray(data) ? data : []];
                })
                .catch(function () {
                  return [email.id, null];
                });
            })
          ).then(function (pairs) {
            if (state.emails !== current) return;
            pairs.forEach(function (pair) {
              state.events[pair[0]] = pair[1];
            });
            renderTable();
          });
        }
      })
      .catch(function (error) {
        state.loading = false;
        state.emails = [];
        renderTable();
        MT.setConnection("bad", "Offline");
        els.alert.innerHTML = MT.errorState(error, "Reload");
        MT.bindRetry(els.alert, load);
      });
  }

  /* ------------------------------------------------------------- init */

  document.addEventListener("DOMContentLoaded", function () {
    cacheEls();

    var debounce;
    els.search.addEventListener("input", function () {
      clearTimeout(debounce);
      debounce = setTimeout(function () {
        state.query = els.search.value;
        state.page = 1;
        renderTable();
      }, 180);
    });

    els.status.addEventListener("change", function () {
      state.status = els.status.value;
      state.page = 1;
      renderTable();
    });

    els.sort.addEventListener("change", function () {
      state.sort = els.sort.value;
      state.page = 1;
      renderTable();
    });

    els.refresh.addEventListener("click", function () {
      load();
    });

    els.drawerClose.addEventListener("click", closeDrawer);
    els.backdrop.addEventListener("click", function (event) {
      if (event.target === els.backdrop) closeDrawer();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !els.backdrop.hidden) closeDrawer();
    });

    els.rows.addEventListener("click", function (event) {
      var row = event.target.closest("tr");
      if (!row || event.target.closest("button")) return;
      var view = row.querySelector("[data-view]");
      if (view) openDrawer(view.getAttribute("data-view"));
    });

    load();
  });
})();
