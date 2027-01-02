// Apply the same per-origin preference as the PinQuest header before first paint.
(() => {
  const root = document.documentElement;
  const bar = document.createElement("meta");
  bar.name = "theme-color";
  document.head.append(bar);
  function syncTheme() {
    let night = false;
    try { night = localStorage.getItem("pinquest.theme") === "night"; } catch {}
    root.classList.toggle("night", night);
    bar.content = night ? "#000000" : "#ffffff";
  }
  syncTheme();
  window.addEventListener("pageshow", syncTheme);
  window.addEventListener("storage", event => {
    if (event.key === "pinquest.theme" || event.key === null) syncTheme();
  });
})();
