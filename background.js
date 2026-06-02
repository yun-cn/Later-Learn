// background.js — service worker

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "save-to-learn-later",
    title: "Save to Learn Later",
    contexts: ["selection"],
    documentUrlPatterns: [
      "https://chatgpt.com/*",
      "https://chat.openai.com/*",
      "https://claude.ai/*",
      "https://gemini.google.com/*"
    ]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== "save-to-learn-later") return;

  const selectedText = info.selectionText.trim();
  if (!selectedText) return;

  const item = {
    id: Date.now().toString(),
    title: selectedText,
    prompt: `Explain "${selectedText}" in detail.`,
    savedAt: Date.now()
  };

  chrome.storage.local.get({ learnQueue: [] }, (data) => {
    const queue = data.learnQueue;
    queue.unshift(item);
    chrome.storage.local.set({ learnQueue: queue });
  });
});

// Toggle side panel when the extension icon is clicked.
// The Side Panel API has no close() method, so we track open state manually
// and toggle via setOptions({ enabled }) to force a close.
const openTabs = new Set();

chrome.action.onClicked.addListener((tab) => {
  if (openTabs.has(tab.id)) {
    openTabs.delete(tab.id);
    chrome.sidePanel.setOptions({ tabId: tab.id, enabled: false });
    // Re-enable immediately so the panel can be opened again next click
    setTimeout(() => {
      chrome.sidePanel.setOptions({ tabId: tab.id, enabled: true, path: "sidepanel.html" });
    }, 0);
  } else {
    openTabs.add(tab.id);
    chrome.sidePanel.setOptions({ tabId: tab.id, enabled: true, path: "sidepanel.html" });
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

// Clean up tracking when a tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  openTabs.delete(tabId);
});

// Listen for messages from content.js or sidepanel.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_QUEUE") {
    chrome.storage.local.get({ learnQueue: [] }, (data) => {
      sendResponse({ queue: data.learnQueue });
    });
    return true; // keep channel open for async response
  }

  if (message.type === "UPDATE_QUEUE") {
    chrome.storage.local.set({ learnQueue: message.queue }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message.type === "INJECT_PROMPT") {
    // Find the most recently focused AI tab across all windows.
    // We can't rely on "active + currentWindow" because the side panel
    // keeps focus on the extension context, not the AI tab.
    const AI_URL_PATTERNS = [
      "https://chatgpt.com/*",
      "https://chat.openai.com/*",
      "https://claude.ai/*",
      "https://gemini.google.com/*"
    ];

    chrome.tabs.query({}, (allTabs) => {
      // Prefer the tab that is currently active in any window, filtered to AI URLs
      const aiTabs = allTabs.filter((t) =>
        AI_URL_PATTERNS.some((p) => {
          const prefix = p.replace("/*", "");
          return t.url && t.url.startsWith(prefix);
        })
      );

      if (aiTabs.length === 0) {
        sendResponse({ ok: false, error: "No AI tab found" });
        return;
      }

      // Prefer an active tab, otherwise take the most recently accessed one
      const target =
        aiTabs.find((t) => t.active) ||
        aiTabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0];

      chrome.tabs.sendMessage(target.id, {
        type: "FILL_INPUT",
        prompt: message.prompt
      }, (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse(response);
        }
      });
    });
    return true;
  }
});
