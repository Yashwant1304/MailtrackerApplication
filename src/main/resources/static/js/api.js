/* api.js — thin, dependency-free client for the MailTracker Spring Boot API.
 * Base URL is configurable (Settings page → localStorage, or window.MAILTRACKER_CONFIG).
 * Only the endpoints that actually exist today are called by default.
 */
(function () {
  "use strict";

  var MT = (window.MT = window.MT || {});

  var DEFAULT_BASE_URL = (window.MAILTRACKER_CONFIG && window.MAILTRACKER_CONFIG.apiBaseUrl) || "https://mailtrackerapplication-production.up.railway.app";  var STORAGE_KEY = "mt.apiBaseUrl";
  var DEFAULT_TIMEOUT = 12000;

  function normalizeBase(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function getBaseUrl() {
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) return normalizeBase(stored);
    } catch (e) {
      /* localStorage unavailable (privacy mode) — fall through */
    }
    return normalizeBase(DEFAULT_BASE_URL);
  }

  function setBaseUrl(url) {
    var normalized = normalizeBase(url);
    try {
      if (normalized) window.localStorage.setItem(STORAGE_KEY, normalized);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* ignore quota/privacy errors */
    }
    return normalized || normalizeBase(DEFAULT_BASE_URL);
  }

  function resetBaseUrl() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* ignore */
    }
    return normalizeBase(DEFAULT_BASE_URL);
  }

  function ApiError(message, options) {
    this.name = "ApiError";
    this.message = message;
    this.status = options && options.status ? options.status : 0;
    this.url = options && options.url ? options.url : "";
    this.body = options && options.body ? options.body : null;
    this.network = !!(options && options.network);
    if (Error.captureStackTrace) Error.captureStackTrace(this, ApiError);
  }
  ApiError.prototype = Object.create(Error.prototype);
  ApiError.prototype.constructor = ApiError;

  function statusMessage(status, body) {
    var serverMessage = body && (body.message || body.error);
    if (status === 400) return serverMessage || "The request was rejected by the server (400).";
    if (status === 401) return "Not authorised (401).";
    if (status === 403) return "Forbidden (403).";
    if (status === 404) return serverMessage || "Not found (404).";
    if (status === 405) return "That endpoint does not accept this method (405). It may not be implemented yet.";
    if (status === 415) return "Unsupported content type (415).";
    if (status === 500) return serverMessage || "The server hit an internal error (500). Check the backend logs.";
    if (status >= 500) return serverMessage || "Server error (" + status + ").";
    return serverMessage || "Request failed (" + status + ").";
  }

  /**
   * request("/api/emails") → parsed JSON (or null for 204/empty).
   * Throws ApiError with { status, network, url, body }.
   */
  function request(path, options) {
    options = options || {};
    var url = getBaseUrl() + path;
    var timeout = options.timeout || DEFAULT_TIMEOUT;
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, timeout);

    var init = {
      method: options.method || "GET",
      headers: {},
      signal: controller.signal
    };

    if (options.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }
    if (options.headers) {
      Object.keys(options.headers).forEach(function (key) {
        init.headers[key] = options.headers[key];
      });
    }

    return fetch(url, init)
      .catch(function (error) {
        if (error && error.name === "AbortError") {
          throw new ApiError("Request timed out after " + Math.round(timeout / 1000) + "s.", { network: true, url: url });
        }
        throw new ApiError("Cannot reach the backend at " + getBaseUrl() + ". Is it running, and is CORS enabled?", {
          network: true,
          url: url
        });
      })
      .then(function (response) {
        return response
          .text()
          .then(function (text) {
            var data = null;
            if (text) {
              try {
                data = JSON.parse(text);
              } catch (parseError) {
                if (response.ok) {
                  throw new ApiError("The server returned a response that is not valid JSON.", {
                    status: response.status,
                    url: url,
                    body: text.slice(0, 300)
                  });
                }
              }
            }
            if (!response.ok) {
              throw new ApiError(statusMessage(response.status, data), {
                status: response.status,
                url: url,
                body: data
              });
            }
            return data;
          });
      })
      .finally(function () {
        clearTimeout(timer);
      });
  }

  /* ---------------------------------------------------------------- endpoints */

  function getEmails() {
    return request("/api/emails").then(function (data) {
      return Array.isArray(data) ? data : [];
    });
  }

  function getEmail(id) {
    return request("/api/emails/" + encodeURIComponent(id));
  }

  function saveEmail(email) {
    return request("/api/emails", { method: "POST", body: email });
  }

  /* Optional endpoints (Phase 6). They may 404 today — callers must handle that. */
  function getAnalyticsSummary() {
    return request("/api/analytics/summary");
  }

  function getDailyActivity(days) {
    return request("/api/analytics/daily?days=" + encodeURIComponent(days || 30));
  }

  function getEmailEvents(id) {
    return request("/api/emails/" + encodeURIComponent(id) + "/events");
  }

  function getSystemStatus() {
    return request("/api/system/status");
  }

  function probeConnection() {
    return request("/api/emails", { timeout: 6000 }).then(function (data) {
      return { ok: true, count: Array.isArray(data) ? data.length : 0 };
    });
  }

  MT.api = {
    ApiError: ApiError,
    getBaseUrl: getBaseUrl,
    setBaseUrl: setBaseUrl,
    resetBaseUrl: resetBaseUrl,
    defaultBaseUrl: normalizeBase(DEFAULT_BASE_URL),
    request: request,
    getEmails: getEmails,
    getEmail: getEmail,
    saveEmail: saveEmail,
    getAnalyticsSummary: getAnalyticsSummary,
    getDailyActivity: getDailyActivity,
    getEmailEvents: getEmailEvents,
    getSystemStatus: getSystemStatus,
    probeConnection: probeConnection
  };
})();
