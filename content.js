(() => {
  let overlay;
  let panel;
  let lastKey = "";
  let hideTimer = null;
  let enabled = false; // 🔴 DEFAULT: PASİF

  /* ---------- STORAGE ---------- */

  chrome.storage.sync.get(["enabled"], (res) => {
    enabled = res.enabled === true;
    updatePanelVisibility();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) {
      enabled = changes.enabled.newValue === true;
      if (!enabled) {
        hideOverlay();
        clearPanel();
      }
      updatePanelVisibility();
    }
  });

  init();

  function init() {
    overlay = createOverlay();
    panel = createPanel();

    document.addEventListener("mousemove", onMouseMove);
    window.addEventListener("scroll", hideOverlay, { passive: true });
    document.addEventListener("mouseleave", hideOverlay);

    updatePanelVisibility();
  }

  /* ---------------- MOUSE ---------------- */

  function onMouseMove(e) {
    if (!enabled) return;

    clearTimeout(hideTimer);

    const range = document.caretRangeFromPoint(e.clientX, e.clientY);
    if (!range || range.startContainer.nodeType !== Node.TEXT_NODE) {
      scheduleHide();
      return;
    }

    const text = range.startContainer.textContent;
    const offset = range.startOffset;
    const word = getWordAt(text, offset);
    if (!word) {
      scheduleHide();
      return;
    }

    const rect = getRect(range.startContainer, word.start, word.end);
    if (!rect || rect.width < 2 || rect.height < 6) {
      scheduleHide();
      return;
    }
        // 👇 Mouse gerçekten kelimenin üstünde mi?
    if (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
    ) {
    scheduleHide();
    return;
    }
    

    const key = `${rect.left}-${rect.top}-${rect.width}-${rect.height}`;
    if (key === lastKey) return;
    lastKey = key;

    showOverlay(rect);
    updatePanel(word.text);
  }

  /* ---------------- WORD ---------------- */

  function getWordAt(text, index) {
    const left = text.slice(0, index).search(/\S+$/);
    const right = text.slice(index).search(/\s/);
    if (left === -1) return null;

    return {
      start: left,
      end: right === -1 ? text.length : index + right,
      text: text.slice(left, right === -1 ? text.length : index + right)
    };
  }

  function getRect(node, start, end) {
    const r = document.createRange();
    r.setStart(node, start);
    r.setEnd(node, end);
    const rect = r.getBoundingClientRect();
    r.detach();
    return rect;
  }

  /* ---------------- OVERLAY ---------------- */

  function showOverlay(rect) {
    overlay.style.left = rect.left + "px";
    overlay.style.top = rect.top + "px";
    overlay.style.width = rect.width + "px";
    overlay.style.height = rect.height + "px";
    overlay.style.opacity = "1";
  }

  function hideOverlay() {
    overlay.style.opacity = "0";
    lastKey = "";
  }

  function scheduleHide() {
    hideTimer = setTimeout(hideOverlay, 80);
  }

  function createOverlay() {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed",
      background: "rgba(86, 101, 240, 0.32)",
      borderRadius: "5px",
      pointerEvents: "none",
      zIndex: 999999,
      opacity: "0",
      transition: "opacity 0.12s ease"
    });
    document.body.appendChild(el);
    return el;
  }

  /* ---------------- PANEL ---------------- */

  function createPanel() {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed",
      top: "80px",
      right: "16px",
      width: "220px",
      padding: "12px",
      fontFamily: "system-ui, sans-serif",
      fontSize: "14px",
      background: "#ffffff",
      border: "1px solid #ddd",
      borderRadius: "8px",
      boxShadow: "0 4px 16px rgba(0,0,0,.12)",
      zIndex: 999999,
      display: "none"
    });

    el.innerHTML = `
      <div style="font-weight:600;margin-bottom:6px" id="w-word">—</div>
      <div style="color:#444" id="w-meanings">—</div>
    `;

    document.body.appendChild(el);
    return el;
  }

  function updatePanelVisibility() {
    panel.style.display = enabled ? "block" : "none";
  }

  function clearPanel() {
    panel.querySelector("#w-word").textContent = "—";
    panel.querySelector("#w-meanings").textContent = "—";
  }

  async function updatePanel(word) {
    panel.querySelector("#w-word").textContent = word;
    panel.querySelector("#w-meanings").textContent = "…";

    const meanings = await translate(word);
    panel.querySelector("#w-meanings").textContent =
      meanings.length ? meanings.join(", ") : "—";
  }

  /* ---------------- TRANSLATE ---------------- */

  async function translate(word) {
    try {
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
          word
        )}&langpair=en|tr`
      );
      const data = await res.json();

      if (!data.matches) return [];

      const unique = [];
      for (const m of data.matches) {
        const t = m.translation.toLowerCase();
        if (!unique.includes(t)) unique.push(t);
        if (unique.length === 2) break;
      }
      return unique;
    } catch {
      return [];
    }
  }
})();
