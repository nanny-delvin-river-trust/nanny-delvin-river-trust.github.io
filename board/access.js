(() => {
  "use strict";
  // A non-secret audience screen on a public static site, not authentication.
  const KEY = "ndrt-board-audience-v1";
  const get = id => document.getElementById(id);
  const gate = get("boardGate"), content = get("boardWorkspace");
  const user = get("boardUser"), code = get("boardCode");
  const form = get("boardAccessForm"), status = get("boardAccessStatus");
  const enter = get("boardEnter");
  let loaded = false;
  function showWorkspace(focus = false) {
    status.textContent = "";
    code.value = "";
    gate.hidden = true;
    content.hidden = false;
    if (!loaded) {
      loaded = true;
      const script = document.createElement("script");
      script.src = "../funding/js/funding.js?v=41";
      script.onerror = () => {
        loaded = false;
        get("fundSummary").textContent = "Funding overview could not load. Please reload this page.";
        script.remove();
      };
      document.head.appendChild(script);
    }
    if (focus) get("boardTitle").focus();
  }
  function lock(focus = false) {
    try { sessionStorage.removeItem(KEY); } catch {}
    content.hidden = true;
    gate.hidden = false;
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
  // Back/forward cache must not restore an exited workspace.
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      try {
        if (sessionStorage.getItem(KEY) === "open") showWorkspace();
        else lock();
      } catch { lock(); }
    }
  });
})();
