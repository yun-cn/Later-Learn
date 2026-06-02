# Learn Later

A Chrome extension for saving concepts from AI conversations into a learning queue.

When ChatGPT, Claude, or Gemini gives you five new concepts in one reply, you can focus on one now and queue the rest for later — without losing your place.

---

## Features

- **Save selected text** via a floating button or right-click context menu
- **Learning queue** displayed in a Chrome Side Panel
- **Click any item** to fill the AI chat input with a ready-made prompt
- **Edit prompts** inline before sending
- **Duplicate detection** — the same concept won't be added twice
- **Persistent storage** via `chrome.storage.local`, no backend required
- Supports **ChatGPT**, **Claude**, and **Gemini**

---

## Installation

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (toggle in the top-right corner)
4. Click **Load unpacked** and select this folder
5. The Learn Later icon will appear in your Chrome toolbar

---

## Usage

### Saving a concept

Select any text on a ChatGPT, Claude, or Gemini page. A **Save to Learn Later** button will appear near your selection. Click it, or use the right-click context menu instead.

A toast notification confirms the item was saved.

### Viewing the queue

Click the Learn Later icon in the toolbar to open the Side Panel. Your saved items appear in order, newest first.

### Learning an item

Click the body of any queue item. The prompt is automatically filled into the AI chat input on the active tab. Press Enter to send it.

### Editing a prompt

Click the pencil icon on any item to edit the title or prompt text before using it.

### Removing items

Click the × icon on an item to remove it, or use the trash icon in the header to clear the entire queue.

---

## File Structure

```
├── manifest.json      — Manifest V3 configuration
├── background.js      — Service worker: context menu, side panel, message routing
├── content.js         — Injected script: floating button, toast, prompt injection
├── sidepanel.html     — Side panel markup
├── sidepanel.js       — Side panel logic: render, edit, delete, inject
├── styles.css         — Side panel styles (dark theme)
└── icons/             — Extension icons (16px, 48px, 128px)
```

---

## Supported Platforms

| Platform | URL |
|---|---|
| ChatGPT | `chatgpt.com`, `chat.openai.com` |
| Claude | `claude.ai` |
| Gemini | `gemini.google.com` |

---

## Notes

- Prompt injection uses platform-specific strategies to work with React (ChatGPT), ProseMirror (Claude), and Quill (Gemini). If a site update changes the input structure, the selector in `content.js` may need updating.
- All data is stored locally in the browser. Clearing extension data or uninstalling will erase the queue.
