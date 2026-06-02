// content.js — injected into ChatGPT, Claude, and Gemini pages

(function () {
  // Detect which AI platform we're on
  function detectPlatform() {
    const host = location.hostname;
    if (host === "chatgpt.com" || host === "chat.openai.com") return "chatgpt";
    if (host === "claude.ai") return "claude";
    if (host === "gemini.google.com") return "gemini";
    return null;
  }

  // ── Selector strategies per platform ────────────────────────────────────────

  const PLATFORM_STRATEGIES = {
    chatgpt: {
      getInput() {
        return (
          document.querySelector("#prompt-textarea") ||
          document.querySelector("textarea[data-id]") ||
          document.querySelector('div[contenteditable="true"]')
        );
      },
      fill(el, text) {
        // ChatGPT uses React; we need to trigger a native input event so React
        // updates its internal state.
        if (el.tagName === "TEXTAREA") {
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            "value"
          ).set;
          nativeInputValueSetter.call(el, text);
        } else {
          // contenteditable div
          el.innerText = text;
        }
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.focus();
      }
    },

    claude: {
      getInput() {
        return (
          document.querySelector(".ProseMirror") ||
          document.querySelector('[contenteditable="true"]')
        );
      },
      fill(el, text) {
        // Claude uses ProseMirror (contenteditable).
        el.focus();
        // Clear existing content
        document.execCommand("selectAll", false, null);
        document.execCommand("delete", false, null);
        // Insert text
        document.execCommand("insertText", false, text);
      }
    },

    gemini: {
      getInput() {
        return (
          document.querySelector(".ql-editor") ||
          document.querySelector("rich-textarea .ql-editor") ||
          document.querySelector('[contenteditable="true"]')
        );
      },
      fill(el, text) {
        // Gemini uses Quill (contenteditable).
        el.focus();
        document.execCommand("selectAll", false, null);
        document.execCommand("delete", false, null);
        document.execCommand("insertText", false, text);
        // Fire an input event so Gemini's framework picks up the change
        el.dispatchEvent(new InputEvent("input", { bubbles: true }));
      }
    }
  };

  // ── Floating "Save" button ────────────────────────────────────────────────

  let floatingBtn = null;

  function createFloatingButton() {
    const btn = document.createElement("button");
    btn.id = "learn-later-save-btn";
    btn.textContent = "Save to Learn Later";
    document.body.appendChild(btn);
    floatingBtn = btn;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const text = window.getSelection().toString().trim();
      if (text) saveSelection(text);
      hideFloatingButton();
    });
  }

  function showFloatingButton(x, y) {
    if (!floatingBtn) createFloatingButton();
    // Position near the selection — prefer showing below and to the right
    const margin = 8;
    floatingBtn.style.left = `${Math.min(x, window.innerWidth - 200)}px`;
    floatingBtn.style.top = `${y + margin}px`;
    floatingBtn.classList.add("visible");
  }

  function hideFloatingButton() {
    if (floatingBtn) floatingBtn.classList.remove("visible");
  }

  document.addEventListener("mouseup", (e) => {
    // Small delay so the selection is finalised before we read it
    setTimeout(() => {
      const selected = window.getSelection().toString().trim();
      if (selected.length > 0) {
        showFloatingButton(e.pageX, e.pageY);
      } else {
        hideFloatingButton();
      }
    }, 10);
  });

  document.addEventListener("mousedown", (e) => {
    if (floatingBtn && !floatingBtn.contains(e.target)) {
      hideFloatingButton();
    }
  });

  // ── Save helper ──────────────────────────────────────────────────────────

  function saveSelection(text) {
    const item = {
      id: Date.now().toString(),
      title: text,
      prompt: `Explain "${text}" in detail.`,
      savedAt: Date.now()
    };

    chrome.storage.local.get({ learnQueue: [] }, (data) => {
      const queue = data.learnQueue;
      // Avoid exact duplicate titles
      const exists = queue.some(
        (q) => q.title.toLowerCase() === text.toLowerCase()
      );
      if (!exists) {
        queue.unshift(item);
        chrome.storage.local.set({ learnQueue: queue }, () => {
          showToast(`Saved: "${text}"`);
        });
      } else {
        showToast(`Already in queue: "${text}"`);
      }
    });
  }

  // ── Toast notification ────────────────────────────────────────────────────

  function showToast(message) {
    const existing = document.getElementById("learn-later-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "learn-later-toast";
    toast.textContent = message;
    document.body.appendChild(toast);

    // Trigger fade-in
    requestAnimationFrame(() => {
      requestAnimationFrame(() => toast.classList.add("visible"));
    });

    setTimeout(() => {
      toast.classList.remove("visible");
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // ── Message listener (from sidepanel.js via background.js) ───────────────

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== "FILL_INPUT") return;

    const platform = detectPlatform();
    if (!platform) {
      sendResponse({ ok: false, error: "Unsupported platform" });
      return;
    }

    const strategy = PLATFORM_STRATEGIES[platform];
    const inputEl = strategy.getInput();

    if (!inputEl) {
      sendResponse({ ok: false, error: "Input element not found" });
      return;
    }

    try {
      strategy.fill(inputEl, message.prompt);
      inputEl.focus();
      sendResponse({ ok: true });
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
  });

  // ── Inject floating button styles ─────────────────────────────────────────

  const style = document.createElement("style");
  style.textContent = `
    #learn-later-save-btn {
      position: absolute;
      z-index: 2147483647;
      padding: 6px 12px;
      background: #4f46e5;
      color: #fff;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,0.25);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.15s ease;
      white-space: nowrap;
    }
    #learn-later-save-btn.visible {
      opacity: 1;
      pointer-events: auto;
    }
    #learn-later-save-btn:hover {
      background: #4338ca;
    }

    #learn-later-toast {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%) translateY(8px);
      z-index: 2147483647;
      padding: 10px 20px;
      background: #1e1e2e;
      color: #fff;
      border-radius: 8px;
      font-size: 14px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      box-shadow: 0 4px 16px rgba(0,0,0,0.3);
      opacity: 0;
      transition: opacity 0.2s ease, transform 0.2s ease;
      pointer-events: none;
    }
    #learn-later-toast.visible {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  `;
  document.head.appendChild(style);
})();
