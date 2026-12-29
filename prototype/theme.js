// Synchronous head script: resolve the palette before styles or body can paint.
(() => {
  const key = "labs.golden.theme.v1";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const valid = value => value === "pearl" || value === "obsidian";
  let saved;
  try { saved=localStorage.getItem(key); } catch {}
  if (!valid(saved)) saved=null;
  // Phase 4 review links are temporary explicit views, never preference writes.
  const review = () => !root.dataset.layout && valid(location.hash.slice(1)) ? location.hash.slice(1) : null;
  const resolve = () => review() ?? saved ?? (system.matches ? "obsidian" : "pearl");
  function apply() {
    const dark = resolve()==="obsidian";
    root.dataset.dark=String(dark);
    root.style.colorScheme=dark?"dark":"light";
    document.querySelector('meta[name="theme-color"]').content=dark?"#090809":"#eee5db";
    root.dispatchEvent(new Event("goldenchange"));
  }
  function select(theme) {
    if (theme!==null && !valid(theme)) return;
    if (review()) history.replaceState(null,"",location.pathname+location.search);
    saved=theme;
    if (root.hasAttribute("data-preview")) return apply();
    try {
      if (theme) localStorage.setItem(key,theme);
      else localStorage.removeItem(key);
    } catch { /* Retain the current choice in memory. */ }
    apply();
  }
  system.addEventListener("change",()=>{if (!saved && !review()) apply();});
  addEventListener("hashchange",apply);
  addEventListener("storage",event=>{
    if (event.key!==key && event.key!==null) return;
    saved=valid(event.newValue)?event.newValue:null;
    apply();
  });
  window.GoldenTheme={select,get explicit(){return !!(saved || review());}};
  apply();
})();
