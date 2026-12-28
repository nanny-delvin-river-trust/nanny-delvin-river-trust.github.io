(() => {
  "use strict";
  // This is a deliberately non-secret audience screen on a public static site.
  const KEY = "ndrt-board-audience-v1";
  const PLAN_PREFIX = "ndrt-web:";
  const get = id => document.getElementById(id);
  const gate = get("boardGate"), content = get("boardMain");
  const user = get("boardUser"), code = get("boardCode");
  const form = get("boardAccessForm"), status = get("boardAccessStatus");
  const enter = get("boardEnter"), saveStatus = get("sharedSaveStatus");
  const error = get("portalError");
  let started = false, dirty = false, locked = true;
  function message(text, bad = false) {
    saveStatus.textContent = text;
    saveStatus.style.color = bad ? "#9b3525" : "#0f5e46";
  }
  // Optimistic, browser-local storage. Preserve unsaved edits if another tab
  // has updated the same record or if browser storage is disabled/full.
  function setupStorage() {
    const saved = new Map();
    window.NDRTLocalPlan = {
      getItem(key) {
        if (!saved.has(key)) {
          try {
            saved.set(key, localStorage.getItem(PLAN_PREFIX + key));
          } catch (e) {
            saved.set(key, null);
            message("Browser storage unavailable. Export JSON before leaving.", true);
            throw e;
          }
        }
        return saved.get(key);
      },
      setItem(key, next) {
        try {
          const previous = this.getItem(key);
          if (localStorage.getItem(PLAN_PREFIX + key) !== previous) {
            message("Another tab changed this plan. Export your edits before reloading.", true);
            throw new Error("Local plan conflict");
          }
          localStorage.setItem(PLAN_PREFIX + key, next);
          saved.set(key, next);
          dirty = false;
          message("Saved in this browser · " + new Date().toLocaleTimeString("en-IE", {hour:"2-digit",minute:"2-digit"}));
        } catch (e) {
          dirty = true;
          if (e.message !== "Local plan conflict") message("Local save failed. Export JSON before leaving.", true);
          throw e;
        }
      }
    };
    window.addEventListener("storage", event => {
      if (event.key === null || event.key.startsWith(PLAN_PREFIX)) {
        message("Plan storage changed in another tab. Reload before editing, or export unsaved edits.", true);
      }
    });
    window.addEventListener("beforeunload", event => {
      if (dirty) { event.preventDefault(); event.returnValue = ""; }
    });
    message("Browser-local plan · not shared");
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error("Could not load " + src)); };
      document.head.appendChild(script);
    });
  }
  async function showWorkspace(focus = false) {
    locked = false;
    status.textContent = "";
    code.value = "";
    gate.hidden = true;
    content.hidden = false;
    get("boardSkip").href = "#boardMain";
    if (focus) get("boardTitle").focus();
    if (started) return;
    started = true;
    try {
      setupStorage();
      await loadScript("funding-register.js?v=7511");
      await loadScript("funding-plan.js?v=7511");
    } catch (e) {
      error.textContent = "The workspace could not load fully. Reload the page to retry.";
      message("Unable to load planner", true);
    }
  }
  function lock(focus = false) {
    locked = true;
    try { sessionStorage.removeItem(KEY); } catch {}
    content.hidden = true;
    gate.hidden = false;
    get("boardSkip").href = "#boardGate";
    form.reset();
    status.textContent = "";
    if (focus) user.focus();
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (user.value.trim().toLowerCase() !== "board" || code.value !== "NDRT") {
      status.textContent = "Username or access code not recognised.";
      code.value = "";
      code.focus();
      return;
    }
    try { sessionStorage.setItem(KEY, "open"); } catch {}
    showWorkspace(true);
  });
  get("boardLock").addEventListener("click", () => lock(true));
  enter.disabled = false;
  try {
    if (sessionStorage.getItem(KEY) === "open") showWorkspace();
  } catch {}
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      try {
        if (sessionStorage.getItem(KEY) === "open") showWorkspace();
        else lock();
      } catch { if (locked) lock(); }
    }
  });
})();


