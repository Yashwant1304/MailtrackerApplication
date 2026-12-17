/* settings.js — API base URL, connection test, Gmail/tracking status display. */
(function () {
  "use strict";

  var MT = window.MT;
  var els = {};

  function setPill(el, state, label) {
    if (!el) return;
    el.className = "pill" + (state === "ok" ? " is-ok" : state === "bad" ? " is-bad" : state === "warn" ? " is-warn" : "");
    var text = el.querySelector(".pill-text");
    if (text) text.textContent = label;
  }

  function paintResult(ok, detail, count) {
    var status = document.getElementById("backend-status");
    var countEl = document.getElementById("backend-count");
    var detailEl = document.getElementById("backend-detail");
    var pill = document.getElementById("backend-pill");

    if (status) status.textContent = ok ? "Reachable" : "Unreachable";
    if (countEl) countEl.textContent = ok && typeof count === "number" ? String(count) : "—";
    if (detailEl) detailEl.textContent = detail;
    setPill(pill, ok ? "ok" : "bad", ok ? "Connected" : "Offline");
    MT.setConnection(ok ? "ok" : "bad", ok ? "Connected" : "Offline");
  }

  function testConnection() {
    var started = performance.now();
    paintResult(false, "Testing " + MT.api.getBaseUrl() + " …", null);
    setPill(document.getElementById("backend-pill"), "warn", "Testing…");

    return MT.api
      .probeConnection()
      .then(function (result) {
        var ms = Math.round(performance.now() - started);
        paintResult(true, "GET /api/emails responded in " + ms + " ms. CORS must allow this origin for browser calls.", result.count);
        MT.toast("Backend reachable (" + ms + " ms)", "success");
        return true;
      })
      .catch(function (error) {
        paintResult(false, error.message || "Connection failed.", null);
        MT.toast(error.network ? "Cannot reach backend — is it running on the saved URL?" : error.message, "error");
        return false;
      });
  }

  function loadGmailStatus() {
    var pill = document.getElementById("gmail-pill");
    var smtp = document.getElementById("gmail-smtp");

    if (MT.demo) {
      setPill(pill, "warn", "Sample");
      if (smtp) smtp.textContent = "Not verified (sample mode)";
      return;
    }

    MT.api
      .getSystemStatus()
      .then(function (status) {
        if (!status || typeof status !== "object") throw new Error("empty");
        var configured = status.gmailConfigured === true;
        setPill(pill, configured ? "ok" : "warn", configured ? "Configured" : "Not configured");
        if (smtp) smtp.textContent = configured ? "Configured" : "Not configured";
      })
      .catch(function (error) {
        // 404 is expected until /api/system/status exists.
        setPill(pill, "warn", "Not available");
        if (smtp) {
          smtp.textContent = error && error.status === 404 ? "Status endpoint missing" : "Unknown";
        }
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    els.base = document.getElementById("base-url");
    els.defaultUrl = document.getElementById("default-url");
    els.save = document.getElementById("save-url");
    els.test = document.getElementById("test-url");
    els.clear = document.getElementById("clear-settings");

    if (els.base) els.base.value = MT.api.getBaseUrl();
    if (els.defaultUrl) els.defaultUrl.textContent = MT.api.defaultBaseUrl;

    if (els.save) {
      els.save.addEventListener("click", function () {
        var value = els.base.value.trim();
        if (!value) {
          MT.toast("Enter a base URL first", "error");
          return;
        }
        if (!/^https?:\/\//i.test(value)) {
          MT.toast("Base URL must start with http:// or https://", "error");
          return;
        }
        MT.api.setBaseUrl(value);
        els.base.value = MT.api.getBaseUrl();
        MT.toast("Saved. Testing connection…", "success");
        testConnection();
      });
    }

    if (els.test) {
      els.test.addEventListener("click", function () {
        testConnection();
      });
    }

    if (els.clear) {
      els.clear.addEventListener("click", function () {
        var value = MT.api.resetBaseUrl();
        els.base.value = value;
        MT.toast("Local settings cleared", "success");
        testConnection();
      });
    }

    if (els.base) {
      els.base.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          els.save.click();
        }
      });
    }

    loadGmailStatus();

    if (MT.demo) {
      paintResult(true, "Sample mode — network calls are disabled on this page.", 0);
      setPill(document.getElementById("backend-pill"), "warn", "Sample");
    } else {
      testConnection();
    }
  });
})();
