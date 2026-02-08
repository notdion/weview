(function () {
  "use strict";

  // ===== Configuration =====
  const scriptTag = document.currentScript || document.querySelector('script[data-session-id]');
  const SESSION_ID = scriptTag ? scriptTag.getAttribute("data-session-id") : null;
  const API_BASE = scriptTag ? scriptTag.getAttribute("data-api-base") || "" : "";

  if (!SESSION_ID) {
    console.warn("[PeerReview] No session ID found. Overlay disabled.");
    return;
  }

  // ===== State =====
  let commentMode = false;
  let existingComments = [];
  let capturedLogs = [];
  const originalConsoleError = console.error;
  const originalFetch = window.fetch;
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  // ===== Shadow DOM Setup =====
  const hostEl = document.createElement("div");
  hostEl.id = "pr-overlay-host";
  hostEl.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
  document.body.appendChild(hostEl);

  const shadow = hostEl.attachShadow({ mode: "open" });

  const styleEl = document.createElement("style");
  styleEl.textContent = `
    * { box-sizing: border-box; margin: 0; padding: 0; }

    .pr-toggle {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #6366f1;
      color: white;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 20px rgba(99, 102, 241, 0.4);
      transition: all 0.2s;
      pointer-events: auto;
      font-size: 24px;
      z-index: 2147483647;
    }
    .pr-toggle:hover { transform: scale(1.1); }
    .pr-toggle.active {
      background: #ef4444;
      box-shadow: 0 4px 20px rgba(239, 68, 68, 0.4);
    }

    .pr-cursor-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      cursor: crosshair;
      pointer-events: auto;
      z-index: 2147483646;
    }

    .pr-comment-form {
      position: fixed;
      background: #1a1a1a;
      border: 1px solid #333;
      border-radius: 12px;
      padding: 16px;
      width: 300px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.5);
      pointer-events: auto;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .pr-comment-form textarea {
      width: 100%;
      min-height: 80px;
      background: #0a0a0a;
      border: 1px solid #333;
      border-radius: 8px;
      color: white;
      padding: 10px;
      font-size: 14px;
      resize: vertical;
      font-family: inherit;
      outline: none;
    }
    .pr-comment-form textarea:focus {
      border-color: #6366f1;
    }
    .pr-comment-form .pr-form-actions {
      display: flex;
      gap: 8px;
      margin-top: 10px;
      justify-content: flex-end;
    }
    .pr-comment-form button {
      padding: 6px 14px;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      transition: opacity 0.2s;
    }
    .pr-comment-form button:hover { opacity: 0.8; }
    .pr-btn-submit {
      background: #6366f1;
      color: white;
    }
    .pr-btn-cancel {
      background: #333;
      color: #999;
    }
    .pr-btn-screenshot {
      background: #333;
      color: #ccc;
      font-size: 11px;
    }

    .pr-pin {
      position: fixed;
      width: 28px;
      height: 28px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      cursor: pointer;
      pointer-events: auto;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      z-index: 2147483645;
    }
    .pr-pin.unresolved { background: #f59e0b; }
    .pr-pin.resolved { background: #22c55e; }
    .pr-pin:hover { transform: rotate(-45deg) scale(1.2); }
    .pr-pin-number {
      transform: rotate(45deg);
      font-size: 11px;
      font-weight: bold;
      color: white;
      font-family: -apple-system, sans-serif;
    }

    .pr-pin-tooltip {
      position: fixed;
      background: #1a1a1a;
      border: 1px solid #333;
      border-radius: 8px;
      padding: 12px;
      max-width: 280px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.4);
      pointer-events: auto;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .pr-pin-tooltip p {
      color: #ededed;
      font-size: 13px;
      line-height: 1.5;
    }
    .pr-pin-tooltip .pr-tooltip-meta {
      color: #737373;
      font-size: 11px;
      margin-top: 6px;
    }
    .pr-pin-tooltip .pr-tooltip-screenshot {
      margin-top: 8px;
      border-radius: 6px;
      overflow: hidden;
      max-height: 150px;
    }
    .pr-pin-tooltip .pr-tooltip-screenshot img {
      width: 100%;
      display: block;
    }

    .pr-notification {
      position: fixed;
      top: 20px;
      right: 20px;
      background: #1a1a1a;
      border: 1px solid #333;
      border-radius: 8px;
      padding: 12px 16px;
      color: #ededed;
      font-size: 13px;
      font-family: -apple-system, sans-serif;
      pointer-events: auto;
      z-index: 2147483647;
      animation: pr-slideIn 0.3s ease;
      box-shadow: 0 4px 16px rgba(0,0,0,0.3);
    }
    @keyframes pr-slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `;
  shadow.appendChild(styleEl);

  const container = document.createElement("div");
  container.id = "pr-overlay";
  shadow.appendChild(container);

  // ===== Toggle Button =====
  const toggleBtn = document.createElement("button");
  toggleBtn.className = "pr-toggle";
  toggleBtn.innerHTML = "&#128172;";
  toggleBtn.title = "Toggle Comment Mode";
  container.appendChild(toggleBtn);

  toggleBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    commentMode = !commentMode;
    toggleBtn.classList.toggle("active", commentMode);
    toggleBtn.innerHTML = commentMode ? "&#10005;" : "&#128172;";
    toggleBtn.title = commentMode ? "Exit Comment Mode" : "Toggle Comment Mode";

    if (commentMode) {
      showCursorOverlay();
    } else {
      removeCursorOverlay();
      removeActiveForm();
    }
  });

  // ===== Cursor Overlay (for click capture) =====
  let cursorOverlay = null;

  function showCursorOverlay() {
    if (cursorOverlay) return;
    cursorOverlay = document.createElement("div");
    cursorOverlay.className = "pr-cursor-overlay";
    container.appendChild(cursorOverlay);

    cursorOverlay.addEventListener("click", function (e) {
      e.stopPropagation();
      e.preventDefault();
      const x = e.clientX;
      const y = e.clientY;
      showCommentForm(x, y);
    });
  }

  function removeCursorOverlay() {
    if (cursorOverlay) {
      cursorOverlay.remove();
      cursorOverlay = null;
    }
  }

  // ===== Comment Form =====
  let activeForm = null;

  function removeActiveForm() {
    if (activeForm) {
      activeForm.remove();
      activeForm = null;
    }
  }

  function showCommentForm(x, y) {
    removeActiveForm();

    const form = document.createElement("div");
    form.className = "pr-comment-form";

    // Position form so it doesn't overflow viewport
    const formWidth = 300;
    const formHeight = 180;
    let left = x + 10;
    let top = y + 10;
    if (left + formWidth > window.innerWidth) left = x - formWidth - 10;
    if (top + formHeight > window.innerHeight) top = y - formHeight - 10;

    form.style.left = left + "px";
    form.style.top = top + "px";

    const textarea = document.createElement("textarea");
    textarea.placeholder = "Leave a comment...";
    form.appendChild(textarea);

    const actions = document.createElement("div");
    actions.className = "pr-form-actions";

    const screenshotBtn = document.createElement("button");
    screenshotBtn.className = "pr-btn-screenshot";
    screenshotBtn.textContent = "📷 Screenshot";
    screenshotBtn.type = "button";
    let screenshotData = null;

    screenshotBtn.addEventListener("click", async function (e) {
      e.stopPropagation();
      screenshotBtn.textContent = "Capturing...";
      screenshotBtn.disabled = true;

      try {
        // Hide overlay temporarily for screenshot
        hostEl.style.display = "none";
        screenshotData = await captureScreenshot();
        hostEl.style.display = "";
        screenshotBtn.textContent = "✅ Captured";
      } catch (err) {
        hostEl.style.display = "";
        screenshotBtn.textContent = "❌ Failed";
        console.warn("[PeerReview] Screenshot failed:", err);
      }
    });

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "pr-btn-cancel";
    cancelBtn.textContent = "Cancel";
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      removeActiveForm();
    });

    const submitBtn = document.createElement("button");
    submitBtn.className = "pr-btn-submit";
    submitBtn.textContent = "Submit";
    submitBtn.type = "button";

    submitBtn.addEventListener("click", async function (e) {
      e.stopPropagation();
      const text = textarea.value.trim();
      if (!text) return;

      submitBtn.textContent = "Sending...";
      submitBtn.disabled = true;

      try {
        await submitComment(text, x, y, screenshotData);
        removeActiveForm();
        showNotification("Comment posted!");
      } catch (err) {
        submitBtn.textContent = "Retry";
        submitBtn.disabled = false;
        console.error("[PeerReview] Submit failed:", err);
      }
    });

    actions.appendChild(screenshotBtn);
    actions.appendChild(cancelBtn);
    actions.appendChild(submitBtn);
    form.appendChild(actions);

    container.appendChild(form);
    activeForm = form;

    // Focus textarea
    setTimeout(function () { textarea.focus(); }, 50);

    // Handle Enter key
    textarea.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        submitBtn.click();
      }
      if (e.key === "Escape") {
        cancelBtn.click();
      }
    });
  }

  // ===== Submit Comment =====
  async function submitComment(text, x, y, screenshotBase64) {
    const payload = {
      session_id: SESSION_ID,
      x: x,
      y: y,
      text: text,
      path: window.location.pathname,
    };

    if (screenshotBase64) {
      payload.screenshot_base64 = screenshotBase64;
    }

    const response = await fetch(API_BASE + "/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error("Failed to post comment: " + response.status);
    }

    const data = await response.json();

    // Add the comment pin
    addCommentPin(data.comment);
    existingComments.push(data.comment);

    return data;
  }

  // ===== Comment Pins =====
  function addCommentPin(comment) {
    const pin = document.createElement("div");
    pin.className = "pr-pin " + (comment.unresolved ? "unresolved" : "resolved");
    pin.style.left = (comment.x - 14) + "px";
    pin.style.top = (comment.y - 28) + "px";
    pin.dataset.commentId = comment.id;

    const num = document.createElement("span");
    num.className = "pr-pin-number";
    num.textContent = existingComments.length + 1;
    pin.appendChild(num);

    let tooltip = null;

    pin.addEventListener("click", function (e) {
      e.stopPropagation();
      // Toggle tooltip
      if (tooltip) {
        tooltip.remove();
        tooltip = null;
        return;
      }

      // Remove any other tooltips
      shadow.querySelectorAll(".pr-pin-tooltip").forEach(function (t) { t.remove(); });

      tooltip = document.createElement("div");
      tooltip.className = "pr-pin-tooltip";
      tooltip.style.left = (comment.x + 20) + "px";
      tooltip.style.top = (comment.y - 10) + "px";

      // Ensure tooltip doesn't overflow
      const tooltipWidth = 280;
      if (comment.x + 20 + tooltipWidth > window.innerWidth) {
        tooltip.style.left = (comment.x - tooltipWidth - 10) + "px";
      }

      const textP = document.createElement("p");
      textP.textContent = comment.text;
      tooltip.appendChild(textP);

      if (comment.screenshot_url) {
        const screenshotDiv = document.createElement("div");
        screenshotDiv.className = "pr-tooltip-screenshot";
        const img = document.createElement("img");
        img.src = comment.screenshot_url;
        img.alt = "Screenshot";
        screenshotDiv.appendChild(img);
        tooltip.appendChild(screenshotDiv);
      }

      const meta = document.createElement("div");
      meta.className = "pr-tooltip-meta";
      meta.textContent = comment.path + " • " + new Date(comment.created_at).toLocaleTimeString();
      tooltip.appendChild(meta);

      container.appendChild(tooltip);
    });

    container.appendChild(pin);
  }

  function updateCommentPin(commentId, unresolved) {
    const pin = shadow.querySelector('[data-comment-id="' + commentId + '"]');
    if (pin) {
      pin.classList.toggle("unresolved", unresolved);
      pin.classList.toggle("resolved", !unresolved);
      if (!unresolved) {
        // Fade out resolved pins
        pin.style.opacity = "0.5";
      }
    }
  }

  // ===== Load Existing Comments =====
  async function loadExistingComments() {
    try {
      const response = await fetch(API_BASE + "/api/comments?session_id=" + SESSION_ID);
      if (!response.ok) return;

      const data = await response.json();
      existingComments = data.comments || [];

      existingComments.forEach(function (comment) {
        addCommentPin(comment);
      });
    } catch (err) {
      console.warn("[PeerReview] Failed to load comments:", err);
    }
  }

  // ===== Screenshot Capture =====
  async function captureScreenshot() {
    // Dynamically load html2canvas
    if (!window.html2canvas) {
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
    }

    const canvas = await window.html2canvas(document.body, {
      useCORS: true,
      scale: 0.5,  // Reduce size
      logging: false,
    });

    // Convert to base64
    const dataUrl = canvas.toDataURL("image/png");
    return dataUrl.split(",")[1]; // Return only the base64 part
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  // ===== Console Error Interception (Phase 8) =====
  console.error = function () {
    var args = Array.prototype.slice.call(arguments);
    var message = args.map(function (a) {
      return typeof a === "object" ? JSON.stringify(a) : String(a);
    }).join(" ");

    capturedLogs.push({
      type: "console_error",
      message: message,
      timestamp: new Date().toISOString(),
    });

    // Send to backend periodically
    scheduleLogFlush();

    // Call original
    return originalConsoleError.apply(console, arguments);
  };

  // ===== Network Error Capture (Phase 8) =====
  window.fetch = function () {
    var args = arguments;
    var url = typeof args[0] === "string" ? args[0] : (args[0] && args[0].url ? args[0].url : "unknown");

    return originalFetch.apply(window, args).then(function (response) {
      if (response.status >= 400) {
        capturedLogs.push({
          type: "network_error",
          message: "HTTP " + response.status + " " + response.statusText + " - " + url,
          timestamp: new Date().toISOString(),
          metadata: { url: url, status: response.status, statusText: response.statusText },
        });
        scheduleLogFlush();
      }
      return response;
    }).catch(function (err) {
      capturedLogs.push({
        type: "network_error",
        message: "Fetch failed: " + url + " - " + err.message,
        timestamp: new Date().toISOString(),
        metadata: { url: url, error: err.message },
      });
      scheduleLogFlush();
      throw err;
    });
  };

  // Patch XHR
  XMLHttpRequest.prototype.open = function (method, url) {
    this._prUrl = url;
    this._prMethod = method;
    return originalXHROpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function () {
    var xhr = this;
    var originalOnLoad = xhr.onload;

    xhr.addEventListener("load", function () {
      if (xhr.status >= 400) {
        capturedLogs.push({
          type: "network_error",
          message: "XHR " + xhr.status + " " + xhr._prMethod + " " + xhr._prUrl,
          timestamp: new Date().toISOString(),
          metadata: { url: xhr._prUrl, method: xhr._prMethod, status: xhr.status },
        });
        scheduleLogFlush();
      }
    });

    xhr.addEventListener("error", function () {
      capturedLogs.push({
        type: "network_error",
        message: "XHR Error: " + xhr._prMethod + " " + xhr._prUrl,
        timestamp: new Date().toISOString(),
        metadata: { url: xhr._prUrl, method: xhr._prMethod },
      });
      scheduleLogFlush();
    });

    return originalXHRSend.apply(this, arguments);
  };

  // ===== Log Flush =====
  let flushTimeout = null;

  function scheduleLogFlush() {
    if (flushTimeout) return;
    flushTimeout = setTimeout(flushLogs, 3000); // Batch logs every 3 seconds
  }

  async function flushLogs() {
    flushTimeout = null;
    if (capturedLogs.length === 0) return;

    var logsToSend = capturedLogs.splice(0, capturedLogs.length);

    try {
      await originalFetch.call(window, API_BASE + "/api/session-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          logsToSend.map(function (log) {
            return {
              session_id: SESSION_ID,
              type: log.type,
              message: log.message,
              metadata: log.metadata || null,
            };
          })
        ),
      });
    } catch (err) {
      // Re-add logs if flush fails
      capturedLogs = logsToSend.concat(capturedLogs);
    }
  }

  // ===== Notification =====
  function showNotification(message) {
    var notif = document.createElement("div");
    notif.className = "pr-notification";
    notif.textContent = message;
    container.appendChild(notif);

    setTimeout(function () {
      notif.style.transition = "opacity 0.3s";
      notif.style.opacity = "0";
      setTimeout(function () { notif.remove(); }, 300);
    }, 3000);
  }

  // ===== Realtime Updates via Supabase =====
  async function setupRealtime() {
    // Load Supabase client from CDN for realtime
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js");

      var supabaseUrl = scriptTag.getAttribute("data-supabase-url");
      var supabaseKey = scriptTag.getAttribute("data-supabase-key");

      if (!supabaseUrl || !supabaseKey || !window.supabase) return;

      var client = window.supabase.createClient(supabaseUrl, supabaseKey);

      client
        .channel("overlay-comments-" + SESSION_ID)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "comments",
            filter: "session_id=eq." + SESSION_ID,
          },
          function (payload) {
            updateCommentPin(payload.new.id, payload.new.unresolved);
          }
        )
        .subscribe();
    } catch (err) {
      console.warn("[PeerReview] Realtime setup failed:", err);
    }
  }

  // ===== Initialize =====
  loadExistingComments();
  setupRealtime();

})();
