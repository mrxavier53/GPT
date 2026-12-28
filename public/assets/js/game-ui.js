// Shared controls. The original select remains the source of form values.
window.GameUI = (() => {
  const root = document.documentElement,
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const game = location.pathname.split("/")[2];
  const budgets = {
    "2048-legendary":["effects"],
    "aim-lab":["particles","effects"],
    "brick-breaker-x":["particles","light","resolution"],
    "color-clash":["particles","background","resolution","shader"],
    "defuse-it":["particles","light","rate"],
    "gravity-shift":["particles","background","resolution"],
    "maze-escape":["effects","light"],
    "neon-snake":["background","light","resolution"],
    "neon-typing-rush":["particles","background","resolution"],
    "pixel-survivor":["background","particles","light","resolution"],
    "reflex-rush":["particles","resolution"],
    "sequence-shock":["particles","background","resolution"],
  };
  const graphics=LabsPerformance.create(budgets[game] || ["effects"], LabsPerformance.gameDefault());
  function motion(){
    root.classList.toggle("minimal-fx",graphics.still);
    root.dataset.graphics=graphics.mode;
  }
  motion();
  graphics.onChange(motion);
  function canvasSize(canvas, w, h, scale) {
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    if(canvas.width===width && canvas.height===height) return false;
    canvas.width=width;
    canvas.height=height;
    return true;
  }
  // Decorative draws never consume the gameplay random stream.
  let seed = (performance.now()*1000 | 0) || 1;
  function randomFX(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function text(el,value){ if(el.textContent!==String(value)) el.textContent=value; }
  function displayNotice(message){
    let note=document.getElementById("graphics-notice");
    if(!note && message){
      note=document.createElement("small");
      note.id="graphics-notice";
      note.setAttribute("role","status");
      const field=document.querySelector("select#quality,select#graphics");
      if(field) (field.closest("label") || field).after(note);
      else document.body.append(note);
    }
    if(note){
      note.hidden=!message;
      note.textContent=message;
    }
  }
  function optionalCanvas(canvas){
    let ctx;
    try { ctx=canvas.getContext("2d"); } catch { /* Optional decorative surface. */ }
    if(!ctx && !root.classList.contains("no-fx-canvas")){
      root.classList.add("no-fx-canvas");
      displayNotice("Canvas unavailable. Using simplified effects. Your settings are unchanged.");
    }
    return ctx;
  }
  function requireCanvas(canvas,options){
    const fail=()=>{
      if(document.querySelector("#drawing-error")) return;
      const modal=document.createElement("dialog");
      modal.id="drawing-error";
      modal.className="game-confirm";
      modal.innerHTML='<h2>Game display unavailable</h2><p>This game needs Canvas 2D. Reload to try again.</p><a href="/">Home</a> <button>Reload</button>';
      modal.querySelector("button").onclick=()=>location.reload();
      document.body.append(modal);
      modal.showModal();
    };
    let context;
    try { context=canvas.getContext("2d",options); } catch { /* Display the recovery dialog below. */ }
    if(!context) fail();
    canvas.addEventListener("contextlost",()=>{
      const pause=document.querySelector("#pause-btn, #pause-button");
      if(pause && !pause.disabled && /pause/i.test(pause.getAttribute("aria-label")||pause.textContent)) pause.click();
      fail();
    });
    return context;
  }
  let popup = null,
    expanded = false,
    fallback = false,
    escapeAt = -Infinity;
  function choose(select) {
    const label = select.closest("label"),
      name =
        select.getAttribute("aria-label") ||
        label?.firstChild?.textContent.trim() ||
        select.labels?.[0]?.textContent.trim() ||
        select.id;
    const field = document.createElement("button"),
      list = document.createElement("div");
    field.type = "button";
    field.className = "game-choice";
    field.setAttribute("role", "combobox");
    field.setAttribute("aria-expanded", "false");
    field.setAttribute("aria-label", name);
    field.setAttribute("aria-haspopup", "listbox");
    list.className = "game-list";
    list.id = select.id + "-options";
    list.hidden = true;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", name);
    field.setAttribute("aria-controls", list.id);
    // A modal dialog makes everything outside its subtree inert.
    const host = select.closest("dialog") || document.body;
    host.append(list);
    select.before(field);
    select.hidden = true;
    select.classList.add("game-source");
    field.id = select.id + "-field";
    if (label) label.htmlFor = field.id;
    let focus,
      query = "",
      typedAt = 0,
      exit;
    const options = Array.from(select.options);
    const rows = options.map((o, i) => {
      const row = document.createElement("div");
      row.id = list.id + "-" + i;
      row.setAttribute("role", "option");
      row.textContent = o.text;
      row.onclick = () => {
        if (!o.disabled) {
          focus = i;
          close(true);
          field.focus({ preventScroll: true });
        }
      };
      list.append(row);
      return row;
    });
    function sync() {
      field.textContent = select.selectedOptions[0]?.text || "Choose";
      field.disabled = select.disabled;
      rows.forEach((row, i) => {
        if(row.textContent!==options[i].text) row.textContent=options[i].text;
        row.setAttribute("aria-selected", String(i === select.selectedIndex));
        row.setAttribute("aria-disabled", String(options[i].disabled));
      });
      if (field.disabled && popup?.field === field) close();
    }
    function position() {
      const r = field.getBoundingClientRect(),
        v = window.visualViewport;
      const w = v?.width || innerWidth,
        h = v?.height || innerHeight,
        x = v?.offsetLeft || 0,
        y = v?.offsetTop || 0;
      if (r.bottom < y || r.top > y + h || !r.width) {
        close();
        return;
      }
      const below = y + h - r.bottom - 14,
        above = r.top - y - 14,
        up = below < Math.min(300, list.scrollHeight) && above > below;
      list.style.width = Math.min(w - 20, Math.max(r.width, 192)) + "px";
      list.style.maxHeight =
        Math.max(48, Math.min(320, up ? above : below)) + "px";
      list.style.left =
        Math.max(x + 10, Math.min(r.left, x + w - list.offsetWidth - 10)) +
        "px";
      list.style.top =
        (up ? r.top - 5 - list.offsetHeight : r.bottom + 5) + "px";
      list.style.transformOrigin = up ? "bottom" : "top";
    }
    function highlight(i) {
      if (i < 0 || i >= rows.length || options[i].disabled) return;
      focus = i;
      rows.forEach((r, n) => r.classList.toggle("current", i === n));
      field.setAttribute("aria-activedescendant", rows[i].id);
      const row = rows[i];
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
      else if (
        row.offsetTop + row.offsetHeight >
        list.scrollTop + list.clientHeight
      )
        list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
    function open() {
      popup?.close();
      exit?.cancel();
      query = "";
      sync();
      popup = { field, list, close, position };
      list.hidden = false;
      list.inert = false;
      field.setAttribute("aria-expanded", "true");
      position();
      highlight(select.selectedIndex);
      if (!reduced.matches)
        list.animate(
          [
            { opacity: 0, transform: "scaleY(.92)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 145, easing: "ease-out" },
        );
    }
    function close(commit = false) {
      if (popup?.field !== field) return;
      popup = null;
      field.setAttribute("aria-expanded", "false");
      field.removeAttribute("aria-activedescendant");
      list.inert = true;
      if (reduced.matches) list.hidden = true;
      else {
        exit = list.animate(
          [{ opacity: 1 }, { opacity: 0, transform: "scaleY(.96)" }],
          95,
        );
        exit.onfinish = () => {
          if (popup?.field !== field) list.hidden = true;
        };
      }
      if (
        commit &&
        focus !== select.selectedIndex &&
        options[focus] &&
        !options[focus].disabled
      ) {
        select.selectedIndex = focus;
        for (const event of ["input", "change"])
          select.dispatchEvent(new Event(event, { bubbles: true }));
      }
    }
    field.onclick = () => (popup?.field === field ? close() : open());
    field.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Tab") {
        close();
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (
        !["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(
          e.key,
        ) &&
        e.key.length !== 1
      )
        return;
      e.preventDefault();
      const active = popup?.field === field;
      if (!active) open();
      if (["Enter", " "].includes(e.key)) {
        if (active && !e.repeat) close(true);
        return;
      }
      const step = ["ArrowUp", "End"].includes(e.key) ? -1 : 1;
      if (e.key.length === 1) {
        const now = performance.now();
        query = (now - typedAt < 650 ? query : "") + e.key.toLowerCase();
        typedAt = now;
        highlight(
          options.findIndex(
            (o) => !o.disabled && o.text.toLowerCase().startsWith(query),
          ),
        );
        return;
      }
      let i =
        e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : focus + step;
      while (options[i]?.disabled) i += step;
      highlight(i);
    };
    list.onmousedown = (e) => e.preventDefault();
    field.addEventListener("keyup", (e) => {
      if (e.key === " ") e.preventDefault();
    });
    select.addEventListener("change", sync);
    select.addEventListener("input", sync);
    new MutationObserver(sync).observe(select, {
      attributes: true,
      subtree: true,
      attributeFilter: ["disabled", "selected"],
    });
    host.addEventListener("close", () => close());
    sync();
  }
  for (const event of ["pointerdown", "focusin"])
    document.addEventListener(
      event,
      (e) => {
        if (
          popup &&
          !popup.list.contains(e.target) &&
          !popup.field.contains(e.target)
        )
          popup.close();
      },
      true,
    );
  for (const target of [window, window.visualViewport].filter(Boolean)) {
    target.addEventListener("resize", () => popup?.position());
    target.addEventListener(
      "scroll",
      (e) => {
        if (popup && e.target !== popup.list) popup.position();
      },
      true,
    );
  }
  function confirmAction(text, accept = "Confirm") {
    popup?.close();
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "game-confirm";
      dialog.innerHTML =
        '<form method="dialog"><h2></h2><button value="no" autofocus>Cancel</button><button value="yes"></button></form>';
      dialog.querySelector("h2").textContent = text;
      dialog.setAttribute("aria-label", text);
      dialog.querySelector("[value=yes]").textContent = accept;
      document.body.append(dialog);
      dialog.onclose = () => {
        dialog.remove();
        resolve(dialog.returnValue === "yes");
      };
      dialog.showModal();
    });
  }
  function syncScreen() {
    const next = Boolean(document.fullscreenElement || fallback);
    if (expanded && !next) escapeAt = performance.now();
    expanded = next;
    root.classList.toggle("game-expanded", expanded);
    for (const btn of document.querySelectorAll(".game-expand")) {
      btn.title = expanded
        ? fallback
          ? "Exit focus mode"
          : "Exit fullscreen"
        : document.fullscreenEnabled
          ? "Enter fullscreen"
          : "Enter focus mode";
      btn.setAttribute("aria-label", btn.title);
      btn.setAttribute("aria-pressed", String(expanded));
      btn
        .querySelector("path")
        .setAttribute(
          "d",
          expanded
            ? "M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"
            : "M8 3H3v5m18 0V3h-5M3 16v5h5m8 0h5v-5",
        );
    }
    cancelAnimationFrame(screenFrame);
    screenFrame=requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
  let screenFrame;
  async function toggle() {
    popup?.close();
    window.dispatchEvent(new Event("gameviewchange"));
    if (fallback) fallback = false;
    else if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {}
    } else if (document.fullscreenEnabled && root.requestFullscreen) {
      try {
        await root.requestFullscreen();
      } catch {
        fallback = true;
      }
    } else fallback = true;
    syncScreen();
  }
  document.addEventListener("fullscreenchange", () => {
    popup?.close();
    window.dispatchEvent(new Event("gameviewchange"));
    syncScreen();
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && popup) {
        e.preventDefault();
        e.stopImmediatePropagation();
        popup.close();
        return;
      }
      if (
        document.querySelector("dialog[open]") &&
        !e.target.closest("dialog")
      ) {
        e.stopImmediatePropagation();
        return;
      }
      if (
        e.key === "Escape" &&
        (expanded || performance.now() - escapeAt < 250) &&
        !document.querySelector("dialog[open],.modal.open,.modal.active")
      ) {
        e.stopImmediatePropagation();
        if (expanded && !e.repeat) toggle();
        return;
      }
    },
    true,
  );
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("select").forEach(choose);
    for (const anchor of document.querySelectorAll(
      "#pause-btn,#pause-button,#history-toggle,#how-to-button,#pause-menu-button",
    )) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "game-expand";
      b.innerHTML =
        '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path/></svg>';
      b.onclick = toggle;
      anchor.after(b);
    }
    syncScreen();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("dialog, input, summary") && e.key !== "Escape")
      e.stopPropagation();
    if (e.target.closest("dialog")) e.stopPropagation();
  });
  function preferences(key, ids) {
    let data = {};
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if(saved && typeof saved==="object" && !Array.isArray(saved)) data=saved;
    } catch {}
    for (const id of ids) {
      const field = document.getElementById(id),
        check = field.type === "checkbox";
      const quality = id==="graphics" || id==="quality";
      if(quality){
        field.prepend(new Option("Game default","inherit"));
        for(const label of ["Ultra","Performance","Compatibility","Static"])
          field.add(new Option(label));
        field.value=LabsPerformance.valid(data[id]) ? data[id] : "inherit";
        const apply=()=>{
          const inherited=LabsPerformance.gameDefault();
          field.options[0].text=`Default (${inherited})`;
          graphics.select(field.value==="inherit" ? inherited : field.value);
        };
        apply();
        field.addEventListener("change",apply);
        addEventListener("pageshow",()=>{
          if(field.value==="inherit" && graphics.mode!==LabsPerformance.gameDefault()){
            apply();
            field.dispatchEvent(new Event("input"));
          }
        });
      }
      if (check && typeof data[id] === "boolean") field.checked = data[id];
      else if (
        !check &&
        Array.from(field.options).some((o) => o.value === data[id])
      )
        field.value = data[id];
      field.addEventListener("change", () => {
        data[id] = check ? field.checked : field.value;
        try {
          localStorage.setItem(key, JSON.stringify(data));
        } catch {}
      });
    }
  }
  // Keep collision coordinates in the game's original logical units.
  function scaleCanvas(canvas, width, height, redraw) {
    const context = canvas.getContext("2d");
    const scale = () => {
      const ratio = Math.min([1,1.15,1.5,2,2][graphics.levels.resolution],
        Math.max(1, (canvas.clientWidth * (devicePixelRatio || 1)) / width));
      const w = Math.round(width * ratio),
        h = Math.round(height * ratio);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      context.setTransform(w / width, 0, 0, h / height, 0, 0);
      redraw();
    };
    const observer=new ResizeObserver(scale);
    observer.observe(canvas);
    // A redraw may restart the game's preview. Never re-enter it from sample().
    let pending=0;
    const off=graphics.onChange(b=>{
      if(b!=="profile" && b!=="resolution") return;
      cancelAnimationFrame(pending);
      pending=requestAnimationFrame(scale);
    });
    return ()=>{off();cancelAnimationFrame(pending);observer.disconnect();};
  }
  return { confirm: confirmAction, preferences, scaleCanvas, graphics, canvasSize, randomFX, text, optionalCanvas, requireCanvas, displayNotice };
})();
