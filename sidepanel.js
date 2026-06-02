// sidepanel.js

(function () {
  // ── State ────────────────────────────────────────────────────────────────

  let queue = [];
  let editingId = null;

  // ── DOM refs ──────────────────────────────────────────────────────────────

  const queueList = document.getElementById("queue-list");
  const emptyState = document.getElementById("empty-state");
  const queueCount = document.getElementById("queue-count");
  const clearAllBtn = document.getElementById("clear-all-btn");

  const modalOverlay = document.getElementById("modal-overlay");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalCancelBtn = document.getElementById("modal-cancel-btn");
  const modalSaveBtn = document.getElementById("modal-save-btn");
  const editTitleInput = document.getElementById("edit-title");
  const editPromptInput = document.getElementById("edit-prompt");

  // ── Storage helpers ───────────────────────────────────────────────────────

  function loadQueue() {
    chrome.storage.local.get({ learnQueue: [] }, (data) => {
      queue = data.learnQueue;
      render();
    });
  }

  function persistQueue() {
    chrome.storage.local.set({ learnQueue: queue });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  function render() {
    queueList.innerHTML = "";
    queueCount.textContent = queue.length;

    if (queue.length === 0) {
      emptyState.style.display = "flex";
      queueList.style.display = "none";
      clearAllBtn.style.display = "none";
      return;
    }

    emptyState.style.display = "none";
    queueList.style.display = "flex";
    clearAllBtn.style.display = "flex";

    queue.forEach((item, index) => {
      const li = document.createElement("li");
      li.className = "queue-item";
      li.dataset.id = item.id;

      li.innerHTML = `
        <div class="item-stripe"></div>
        <div class="item-body" title="Click to fill AI input with this prompt">
          <p class="item-title">${escapeHtml(item.title)}</p>
          <p class="item-prompt">${escapeHtml(item.prompt)}</p>
        </div>
        <div class="item-actions">
          <button class="btn-icon action-edit" data-id="${item.id}" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="btn-icon action-delete" data-id="${item.id}" title="Remove">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      `;

      // Click on item body → inject prompt into AI input
      li.querySelector(".item-body").addEventListener("click", () =>
        injectPrompt(item)
      );

      li.querySelector(".action-edit").addEventListener("click", (e) => {
        e.stopPropagation();
        openEditModal(item);
      });

      li.querySelector(".action-delete").addEventListener("click", (e) => {
        e.stopPropagation();
        deleteItem(item.id);
      });

      queueList.appendChild(li);
    });
  }

  // ── Inject prompt into active AI tab ─────────────────────────────────────

  function injectPrompt(item) {
    // Flash the item to give visual feedback
    const li = queueList.querySelector(`[data-id="${item.id}"]`);
    if (li) {
      li.classList.add("injecting");
      setTimeout(() => li.classList.remove("injecting"), 600);
    }

    chrome.runtime.sendMessage(
      { type: "INJECT_PROMPT", prompt: item.prompt },
      (response) => {
        if (chrome.runtime.lastError || !response?.ok) {
          showBanner(
            "Could not fill input. Make sure you have an AI chat tab open.",
            "error"
          );
        } else {
          showBanner(`Prompt sent to input for: "${item.title}"`, "success");
        }
      }
    );
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  function deleteItem(id) {
    queue = queue.filter((item) => item.id !== id);
    persistQueue();
    render();
  }

  // ── Clear all ─────────────────────────────────────────────────────────────

  clearAllBtn.addEventListener("click", () => {
    if (queue.length === 0) return;
    if (confirm(`Remove all ${queue.length} item(s) from the queue?`)) {
      queue = [];
      persistQueue();
      render();
    }
  });

  // ── Edit modal ────────────────────────────────────────────────────────────

  function openEditModal(item) {
    editingId = item.id;
    editTitleInput.value = item.title;
    editPromptInput.value = item.prompt;
    modalOverlay.classList.add("open");
    editTitleInput.focus();
  }

  function closeModal() {
    modalOverlay.classList.remove("open");
    editingId = null;
  }

  modalCloseBtn.addEventListener("click", closeModal);
  modalCancelBtn.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  modalSaveBtn.addEventListener("click", () => {
    if (!editingId) return;
    const newTitle = editTitleInput.value.trim();
    const newPrompt = editPromptInput.value.trim();
    if (!newTitle || !newPrompt) return;

    queue = queue.map((item) =>
      item.id === editingId
        ? { ...item, title: newTitle, prompt: newPrompt }
        : item
    );
    persistQueue();
    render();
    closeModal();
  });

  // Allow Escape to close modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.classList.contains("open")) {
      closeModal();
    }
  });

  // ── Banner notification ───────────────────────────────────────────────────

  function showBanner(message, type = "success") {
    const existing = document.getElementById("ll-banner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "ll-banner";
    banner.className = `banner banner-${type}`;
    banner.textContent = message;
    document.querySelector(".app").prepend(banner);

    setTimeout(() => {
      banner.classList.add("banner-hide");
      setTimeout(() => banner.remove(), 300);
    }, 3000);
  }

  // ── Live storage sync (handles saves from context menu) ──────────────────

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.learnQueue) {
      queue = changes.learnQueue.newValue || [];
      render();
    }
  });

  // ── Utilities ─────────────────────────────────────────────────────────────

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // ── Init ──────────────────────────────────────────────────────────────────

  loadQueue();
})();
