(() => {
  "use strict";
  const tools = window.LXT_TOOLS,
    byId = new Map(tools.map((t) => [t.id, t])),
    cats = ["All", "Favorites", ...new Set(tools.map((t) => t.cat))];
  const storage = {
    get(k, d) {
      try {
        const value = JSON.parse(localStorage.getItem(k)) ?? d;
        if (Array.isArray(d))
          return Array.isArray(value) ? value.filter((id) => byId.has(id)) : d;
        return value;
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    },
  };
  let fav = new Set(storage.get("lxtToolFavorites", [])),
    recent = storage.get("lxtToolRecent", []),
    toastTimer;
  const esc = (s) =>
    String(s).replace(
      /[&<>'"]/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          "'": "&#39;",
          '"': "&quot;",
        })[c],
    );
  const header = () =>
    `<header class="tools-header"><div class="tools-header-inner"><a class="tools-brand" href="/sites/tools/"><img src="/assets/images/branding/lxt-studios-192.png" alt=""><span><small>LEGENDARY LABS BY</small><strong>LXT STUDIOS // TOOLS</strong></span></a><nav class="tools-nav"><button class="icon-btn" id="theme-toggle">THEME</button><button class="icon-btn" id="music-toggle">MUSIC OFF</button><a class="back-btn" href="/"><span>BACK TO </span>HUB</a></nav></div></header>`;
  const footer = () =>
    `<footer class="tools-footer"><img src="/assets/images/branding/lxt-studios-32.png" alt="">Legendary Tools • 50 private browser utilities • © LXT Studios</footer><div class="toast" id="toast" role="status" aria-live="polite"></div>`;
  function notice(s) {
    const e = document.getElementById("toast");
    if (!e) return;
    e.textContent = s;
    e.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => e.classList.remove("show"), 1800);
  }
  function card(t) {
    const colors = {
      Developer: "#48d7ff",
      Text: "#9d72ff",
      Design: "#ff72b6",
      Math: "#7ce7a5",
      Health: "#66d8ca",
      Date: "#ffb35c",
      Finance: "#ffd75a",
      Security: "#ff7188",
      Data: "#79a7ff",
    };
    return `<article class="tool-card" style="--card-accent:${colors[t.cat]}"><div class="tool-card-top"><span class="tool-icon">${esc(t.icon)}</span><button class="favorite ${fav.has(t.id) ? "active" : ""}" data-fav="${t.id}" aria-pressed="${fav.has(t.id)}" aria-label="Favorite ${esc(t.name)}">★</button></div><h3><a href="/sites/tools/${t.id}/">${esc(t.name)}</a></h3><p>${esc(t.desc)}</p><small>${t.cat}</small></article>`;
  }
  function bindFav() {
    document.querySelectorAll("[data-fav]").forEach(
      (b) =>
        (b.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fav.has(b.dataset.fav)
            ? fav.delete(b.dataset.fav)
            : fav.add(b.dataset.fav);
          storage.set("lxtToolFavorites", [...fav]);
          document
            .querySelectorAll(`[data-fav="${b.dataset.fav}"]`)
            .forEach((x) => {
              x.classList.toggle("active", fav.has(b.dataset.fav));
              x.setAttribute("aria-pressed", fav.has(b.dataset.fav));
            });
          if (document.querySelector('[data-cat="Favorites"].active'))
            document.getElementById("search").dispatchEvent(new Event("input"));
          notice(
            fav.has(b.dataset.fav)
              ? "Added to favorites"
              : "Removed from favorites",
          );
        }),
    );
  }
  function chrome() {
    document.documentElement.classList.toggle(
      "light",
      storage.get("lxtToolsTheme", "dark") === "light",
    );
    document.getElementById("theme-toggle").onclick = () => {
      const light = document.documentElement.classList.toggle("light");
      storage.set("lxtToolsTheme", light ? "light" : "dark");
    };
    const a = new Audio("/assets/audio/legendary-labs-bg.mp3"),
      b = document.getElementById("music-toggle");
    a.loop = true;
    a.volume = 0.25;
    b.onclick = async () => {
      if (a.paused) {
        try {
          await a.play();
          b.textContent = "MUSIC ON";
        } catch {
          notice("Browser blocked audio");
        }
      } else {
        a.pause();
        b.textContent = "MUSIC OFF";
      }
    };
  }
  function hub() {
    document.getElementById("app").innerHTML =
      `${header()}<main class="tools-main"><section class="hub-hero"><div><div class="eyebrow">50 LOCAL-FIRST UTILITIES // LXT SYSTEM 01</div><h1>LEGENDARY <span>TOOLS.</span></h1><p>A focused utility deck for code, content, color, calculations, files, and everyday browser work.</p></div><div class="hero-stat"><b>50</b><span>TOOLS // ZERO SIGN-IN</span></div></section><div class="privacy-note"><span>◆</span><span><b>Privacy by default.</b> Inputs stay in this browser. No tool data is sent to our server.</span></div><section class="hub-controls"><label class="search-wrap"><input id="search" type="search" placeholder="Search all 50 tools..."><span>⌕</span></label><div class="categories">${cats.map((c, i) => `<button class="filter ${i ? "" : "active"}" data-cat="${c}">${c}</button>`).join("")}</div></section><div id="recent"></div><div class="section-title"><h2>Utility Library</h2><span id="count">50 tools</span></div><section class="tool-grid" id="grid">${tools.map(card).join("")}</section></main>${footer()}`;
    let cat = "All";
    const search = document.getElementById("search"),
      grid = document.getElementById("grid");
    function filter() {
      const q = search.value.toLowerCase(),
        list = tools.filter(
          (t) =>
            (cat === "All" ||
              t.cat === cat ||
              (cat === "Favorites" && fav.has(t.id))) &&
            `${t.name} ${t.desc} ${t.cat}`.toLowerCase().includes(q),
        );
      document.getElementById("recent").hidden = cat !== "All" || !!q;
      grid.innerHTML = list.length
        ? list.map(card).join("")
        : `<div class="empty-state"><strong>No tools found.</strong><p>Try another search or category.</p></div>`;
      document.getElementById("count").textContent =
        `${list.length} tool${list.length === 1 ? "" : "s"}`;
      bindFav();
    }
    search.setAttribute("aria-label", "Search tools");
    search.oninput = filter;
    document.querySelector(".categories").onclick = (e) => {
      const b = e.target.closest("[data-cat]");
      if (!b) return;
      cat = b.dataset.cat;
      document
        .querySelectorAll(".filter")
        .forEach((x) => x.classList.toggle("active", x === b));
      filter();
    };
    const used = recent
      .map((id) => byId.get(id))
      .filter(Boolean)
      .slice(0, 4);
    if (used.length)
      document.getElementById("recent").innerHTML =
        `<div class="section-title"><h2>Recently Used</h2><span>On this device</span></div><section class="tool-grid">${used.map(card).join("")}</section>`;
    bindFav();
    chrome();
  }
  function field(f) {
    const [id, label, type, value, opts] = f;
    if (type === "textarea")
      return `<label class="field"><span class="field-label">${label}<small>LOCAL INPUT</small></span><textarea id="f-${id}" spellcheck="false">${esc(value)}</textarea></label>`;
    if (type === "select")
      return `<label class="field"><span class="field-label">${label}</span><select id="f-${id}">${opts.map(([v, n]) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
    if (type === "checkbox")
      return `<label class="check-field"><input id="f-${id}" type="checkbox" ${value ? "checked" : ""}> ${label}</label>`;
    return `<label class="field"><span class="field-label">${label}</span><input id="f-${id}" type="${type}" value="${esc(value)}" ${type === "number" ? 'step="any"' : ""}></label>`;
  }
  function page(t) {
    recent = [t.id, ...recent.filter((x) => x !== t.id)].slice(0, 8);
    storage.set("lxtToolRecent", recent);
    document.title = `${t.name} | Legendary Tools`;
    document.getElementById("app").innerHTML =
      `${header()}<main class="tools-main tool-page"><section class="tool-page-head"><div><div class="eyebrow">${t.cat} TOOL // PRIVATE BY DEFAULT</div><h1>${esc(t.name)}</h1><p>${esc(t.desc)}</p></div><button class="tool-fav ${fav.has(t.id) ? "active" : ""}" id="page-fav">★ ${fav.has(t.id) ? "FAVORITED" : "FAVORITE"}</button></section><div class="privacy-note"><span>◆</span><span><b>Runs locally.</b> Your input is processed on this device and is not uploaded.</span></div><form class="workspace" id="form"><section class="workspace-panel"><div class="panel-heading"><h2>INPUT</h2><span>${esc(t.icon)} // ${t.cat.toUpperCase()}</span></div>${t.fields.map(field).join("")}<div class="run-actions"><button class="primary-btn">RUN TOOL</button><button class="secondary-btn" type="reset">RESET</button></div><p class="tool-note">Invalid input returns a clear error instead of failing silently.</p></section><section class="workspace-panel"><div class="panel-heading"><h2>OUTPUT</h2><div class="output-actions"><button class="secondary-btn" id="copy" type="button">COPY</button><button class="secondary-btn" id="download" type="button">DOWNLOAD</button><button class="secondary-btn" id="clear" type="button">CLEAR</button></div></div><pre class="output" id="output" tabindex="0">Ready. Enter values and run the tool.</pre><div class="output-preview" id="preview" hidden></div></section></form><section class="related"><h2>More ${t.cat} tools</h2><div class="related-links">${tools
        .filter((x) => x.cat === t.cat && x.id !== t.id)
        .slice(0, 5)
        .map((x) => `<a href="../${x.id}/">${esc(x.name)}</a>`)
        .join("")}</div></section></main>${footer()}`;
    const form = document.getElementById("form"),
      out = document.getElementById("output"),
      preview = document.getElementById("preview");
    out.setAttribute("aria-live", "polite");
    if (t.id === "password-strength-checker") {
      const password = document.getElementById("f-input");
      password.type = "password";
      password.autocomplete = "off";
    }
    let download = "",
      version = 0;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const current = ++version;
      download = "";
      out.classList.remove("error");
      out.textContent = "Processing...";
      preview.hidden = true;
      try {
        const v = {};
        t.fields.forEach(([id]) => {
          const el = document.getElementById(`f-${id}`);
          if (el.value.length > 500000)
            throw Error("Limit input to 500,000 characters.");
          v[id] =
            el.type === "checkbox"
              ? el.checked
              : el.type === "file"
                ? el.files[0]
                : el.value;
        });
        const r = await run(t.id, v),
          data = typeof r === "object" ? r : { text: String(r) };
        if (current !== version) return;
        out.textContent = data.text ?? "Preview generated below.";
        download = data.download || data.text || "";
        if (data.preview) {
          preview.innerHTML = data.preview;
          preview.hidden = false;
        }
        notice("Tool completed");
      } catch (e) {
        if (current !== version) return;
        out.textContent = `Error: ${e.message || "Could not process input."}`;
        out.classList.add("error");
        download = "";
      }
    };
    form.onreset = () => {
      version++;
      download = "";
      out.textContent = "Ready. Enter values and run the tool.";
      out.classList.remove("error");
      preview.hidden = true;
    };
    document.getElementById("copy").onclick = () => copy(out.textContent);
    document.getElementById("download").onclick = () => {
      if (!download) return notice("Run the tool first");
      if (t.id === "favicon-generator")
        return preview.querySelector("a").click();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([download], { type: "text/plain" }),
      );
      const ext =
        {
          "svg-placeholder-generator": "svg",
          "json-to-csv": "csv",
          "csv-to-json": "json",
          "json-formatter": "json",
        }[t.id] || "txt";
      a.download = `${t.id}-output.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 500);
    };
    document.getElementById("clear").onclick = () => {
      version++;
      download = "";
      out.textContent = "";
      preview.hidden = true;
    };
    document.getElementById("page-fav").onclick = () => {
      fav.has(t.id) ? fav.delete(t.id) : fav.add(t.id);
      storage.set("lxtToolFavorites", [...fav]);
      const button = document.getElementById("page-fav");
      button.classList.toggle("active", fav.has(t.id));
      button.textContent = fav.has(t.id) ? "★ FAVORITED" : "★ FAVORITE";
    };
    chrome();
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const a = document.createElement("textarea");
      a.value = text;
      document.body.appendChild(a);
      a.select();
      document.execCommand("copy");
      a.remove();
    }
    notice("Copied");
  }
  const n = (v, name = "Value") => {
      const x = Number(v);
      if (!String(v).trim() || !Number.isFinite(x))
        throw Error(`${name} must be a valid number.`);
      return x;
    },
    hex = (s) => {
      s = String(s).replace(/^#/, "");
      if (!/^[\da-f]{3}([\da-f]{3})?$/i.test(s))
        throw Error("Enter a valid HEX color.");
      if (s.length === 3) s = [...s].map((c) => c + c).join("");
      return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
    },
    toHex = (a) =>
      "#" +
      a
        .map((x) => Math.round(x).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase(),
    gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a) || 1),
    fmt = (s) =>
      `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  function hsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const M = Math.max(r, g, b),
      m = Math.min(r, g, b),
      l = (M + m) / 2;
    let h = 0,
      s = 0;
    if (M !== m) {
      const d = M - m;
      s = l > 0.5 ? d / (2 - M - m) : d / (M + m);
      h =
        M === r
          ? (g - b) / d + (g < b ? 6 : 0)
          : M === g
            ? (b - r) / d + 2
            : (r - g) / d + 4;
      h /= 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }
  function hslHex(h, s, l) {
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12,
      a = s * Math.min(l, 1 - l),
      f = (n) =>
        l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
  }
  function lum(a) {
    return a
      .map((v) =>
        (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
      )
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  }
  function rand(min, max) {
    if (
      !Number.isSafeInteger(min) ||
      !Number.isSafeInteger(max) ||
      max < min ||
      max - min >= 2 ** 32
    )
      throw Error("Choose a range of up to 2³² safe integers.");
    const range = max - min + 1,
      a = new Uint32Array(1),
      limit = Math.floor(2 ** 32 / range) * range;
    do crypto.getRandomValues(a);
    while (a[0] >= limit);
    return min + (a[0] % range);
  }
  function regexTask(v) {
    return new Promise((resolve, reject) => {
      const worker = new Worker("/sites/tools/shared/regex.js");
      function finish(result, error) {
        clearTimeout(timer);
        worker.terminate();
        if (error) reject(Error(error));
        else resolve(result);
      }
      const timer = setTimeout(
        () => finish(null, "Pattern exceeded the time limit."),
        1500,
      );
      worker.onerror = () => finish(null, "Pattern worker unavailable.");
      worker.onmessage = ({ data }) => finish(data.result, data.error);
      worker.postMessage(v);
    });
  }
  async function run(id, v) {
    if (
      v.count !== undefined &&
      (!Number.isInteger(n(v.count)) ||
        n(v.count) < 1 ||
        n(v.count) > (id === "random-number-generator" ? 1000 : 100))
    )
      throw Error("Enter a positive whole count within the tool limit.");
    if (id === "json-formatter")
      return JSON.stringify(
        JSON.parse(v.input),
        null,
        v.indent === "min" ? 0 : n(v.indent),
      );
    if (id === "json-validator") {
      const x = JSON.parse(v.input);
      return `Valid JSON\nRoot: ${Array.isArray(x) ? "array" : x === null ? "null" : typeof x}\nKeys/items: ${x && typeof x === "object" ? Object.keys(x).length : "n/a"}`;
    }
    if (id === "base64-converter")
      return v.mode === "encode"
        ? btoa(unescape(encodeURIComponent(v.input)))
        : decodeURIComponent(escape(atob(v.input.trim())));
    if (id === "url-encoder")
      return v.mode === "encode"
        ? encodeURIComponent(v.input)
        : decodeURIComponent(v.input);
    if (id === "html-entities") {
      if (v.mode === "encode") return esc(v.input);
      const a = document.createElement("textarea");
      a.innerHTML = v.input;
      return a.value;
    }
    if (id === "jwt-decoder") {
      const p = v.input.split("."),
        d = (s) =>
          JSON.parse(
            decodeURIComponent(
              escape(
                atob(
                  s
                    .replace(/-/g, "+")
                    .replace(/_/g, "/")
                    .padEnd(Math.ceil(s.length / 4) * 4, "="),
                ),
              ),
            ),
          );
      if (p.length < 2) throw Error("JWT needs header and payload sections.");
      return `HEADER\n${JSON.stringify(d(p[0]), null, 2)}\n\nPAYLOAD\n${JSON.stringify(d(p[1]), null, 2)}\n\nDecoded only; signature not verified.`;
    }
    if (id === "uuid-generator")
      return Array.from(
        { length: Math.min(100, Math.max(1, n(v.count))) },
        () => crypto.randomUUID(),
      ).join("\n");
    if (id === "regex-tester") {
      if (v.input.length > 100000)
        throw Error("Text limit is 100,000 characters.");
      return regexTask(v);
    }
    if (id === "hash-generator") {
      const b = await crypto.subtle.digest(
        v.algorithm,
        new TextEncoder().encode(v.input),
      );
      return [...new Uint8Array(b)]
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
    }
    if (id === "timestamp-converter") {
      const s = v.input.trim(),
        d = /^-?\d+$/.test(s)
          ? new Date(Number(s) * (s.length <= 10 ? 1000 : 1))
          : new Date(s);
      if (isNaN(d)) throw Error("Enter a timestamp or valid date.");
      return `ISO: ${d.toISOString()}\nLocal: ${d.toLocaleString()}\nUnix seconds: ${Math.floor(d / 1000)}\nUnix milliseconds: ${d.getTime()}`;
    }
    if (id === "word-counter") {
      const w = (v.input.trim().match(/\S+/g) || []).length;
      return `Words: ${w}\nCharacters: ${v.input.length}\nWithout spaces: ${v.input.replace(/\s/g, "").length}\nLines: ${v.input ? v.input.split(/\r?\n/).length : 0}\nReading time: ${Math.max(1, Math.ceil(w / 220))} min`;
    }
    if (id === "case-converter") return cases(v.input, v.case);
    if (id === "text-diff") return diff(v.a, v.b);
    if (id === "lorem-ipsum")
      return lorem(v.kind, Math.min(100, Math.max(1, n(v.count))));
    if (id === "slug-generator")
      return v.input
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    if (id === "duplicate-line-remover") {
      const seen = new Set();
      return v.input
        .split(/\r?\n/)
        .filter((s) => {
          const k = v.sensitive ? s : s.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .join("\n");
    }
    if (id === "line-sorter") {
      const a = v.input.split(/\r?\n/);
      if (v.sort === "za") a.sort((x, y) => y.localeCompare(x));
      else if (v.sort === "numeric") a.sort((x, y) => Number(x) - Number(y));
      else if (v.sort === "length") a.sort((x, y) => x.length - y.length);
      else if (v.sort === "random") a.sort(() => Math.random() - 0.5);
      else a.sort((x, y) => x.localeCompare(y));
      return a.join("\n");
    }
    if (id === "find-replace") {
      if (!v.find) throw Error("Enter a search term.");
      if (v.input.length * (v.replace.length + 1) > 5000000)
        throw Error("Reduce the input or replacement length.");
      return v.regex ? regexTask(v) : v.input.split(v.find).join(v.replace);
    }
    if (id === "text-reverser")
      return v.mode === "words"
        ? v.input.split(/(\s+)/).reverse().join("")
        : v.mode === "lines"
          ? v.input.split(/\r?\n/).reverse().join("\n")
          : [...v.input].reverse().join("");
    if (id === "whitespace-cleaner")
      return v.input
        .split(/\r?\n/)
        .map((s) => s.trim().replace(/[ \t]+/g, " "))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    if (id === "color-converter") {
      const a = hex(v.input),
        b = hsl(...a);
      return `HEX: ${toHex(a)}\nRGB: rgb(${a.join(", ")})\nHSL: hsl(${b[0]}, ${b[1]}%, ${b[2]}%)`;
    }
    if (id === "gradient-generator") {
      const css = `linear-gradient(${n(v.angle)}deg, ${v.a}, ${v.b})`;
      return {
        text: `background: ${css};`,
        preview: `<div style="min-height:230px;border-radius:10px;background:${css}"></div>`,
      };
    }
    if (id === "palette-generator") {
      const a = hsl(...hex(v.color)),
        colors = [-28, -14, 0, 14, 28].map((o) =>
          hslHex(
            (a[0] + o + 360) % 360,
            Math.min(92, a[1] + 8),
            Math.max(20, Math.min(82, a[2] + o / 3)),
          ),
        );
      return {
        text: colors.join("\n"),
        preview: `<div class="swatch-preview">${colors.map((c) => `<span style="background:${c}">${c}</span>`).join("")}</div>`,
      };
    }
    if (id === "contrast-checker") {
      const a = lum(hex(v.foreground)),
        b = lum(hex(v.background)),
        r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return {
        text: `Ratio: ${r.toFixed(2)}:1\nAA normal: ${r >= 4.5 ? "PASS" : "FAIL"}\nAA large: ${r >= 3 ? "PASS" : "FAIL"}\nAAA normal: ${r >= 7 ? "PASS" : "FAIL"}`,
        preview: `<div style="min-height:230px;display:grid;place-items:center;background:${v.background};color:${v.foreground};font:800 2rem system-ui">Legendary contrast</div>`,
      };
    }
    if (id === "box-shadow-generator") {
      const a = hex(v.color),
        shadow = `${n(v.x)}px ${n(v.y)}px ${Math.max(0, n(v.blur))}px ${n(v.spread)}px rgba(${a.join(",")},${Math.max(0, Math.min(1, n(v.opacity)))})`;
      return {
        text: `box-shadow: ${shadow};`,
        preview: `<div style="width:150px;height:150px;margin:40px auto;background:#48d7ff;border-radius:18px;box-shadow:${shadow}"></div>`,
      };
    }
    if (id === "border-radius-generator") {
      const css = [v.tl, v.tr, v.br, v.bl]
        .map(n)
        .map((x) => Math.max(0, x) + "px")
        .join(" ");
      return {
        text: `border-radius: ${css};`,
        preview: `<div style="width:190px;height:190px;margin:20px auto;background:linear-gradient(135deg,#9d72ff,#48d7ff);border-radius:${css}"></div>`,
      };
    }
    if (id === "css-clamp-calculator") {
      const a = n(v.min),
        b = n(v.max),
        c = n(v.minvw),
        d = n(v.maxvw);
      if (d <= c || b <= a) throw Error("Maximums must exceed minimums.");
      const s = ((b - a) / (d - c)) * 100,
        i = a - (s * c) / 100;
      return `clamp(${(a / 16).toFixed(3)}rem, ${(i / 16).toFixed(3)}rem + ${s.toFixed(3)}vw, ${(b / 16).toFixed(3)}rem)`;
    }
    if (id === "px-rem-converter") {
      const a = n(v.value),
        r = n(v.root);
      if (r <= 0) throw Error("Root must be positive.");
      return v.from === "px" ? `${a}px = ${a / r}rem` : `${a}rem = ${a * r}px`;
    }
    if (id === "aspect-ratio-calculator") {
      const w = n(v.width),
        h = n(v.height),
        nw = n(v.newWidth),
        g = gcd(Math.round(w), Math.round(h));
      if (w <= 0 || h <= 0 || nw <= 0)
        throw Error("Dimensions must be positive.");
      return `Ratio: ${Math.round(w) / g}:${Math.round(h) / g}\nDecimal: ${(w / h).toFixed(4)}\nAt ${nw}px wide: ${((nw * h) / w).toFixed(2)}px high`;
    }
    if (id === "svg-placeholder-generator") {
      const w = n(v.width),
        h = n(v.height),
        label = esc(v.text),
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${v.background}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="${v.foreground}" font-family="system-ui" font-size="${Math.max(16, Math.min(w, h) / 12)}" font-weight="700">${label}</text></svg>`;
      return {
        text: svg,
        download: svg,
        preview: `<img alt="SVG preview" src="data:image/svg+xml,${encodeURIComponent(svg)}">`,
      };
    }
    if (id === "calculator") return String(calc(v.input));
    if (id === "percentage-calculator") {
      const a = n(v.x),
        b = n(v.y);
      if (v.mode === "of") return `${a}% of ${b} = ${(a / 100) * b}`;
      if (v.mode === "is" ? !b : !a)
        throw Error("The denominator cannot be zero.");
      return v.mode === "is"
        ? `${a} is ${(a / b) * 100}% of ${b}`
        : `Change: ${((b - a) / Math.abs(a)) * 100}%`;
    }
    if (id === "unit-converter")
      return units(
        v.category,
        n(v.value),
        v.from.toLowerCase(),
        v.to.toLowerCase(),
      );
    if (id === "temperature-converter") {
      const a = n(v.value),
        c =
          v.from === "C" ? a : v.from === "F" ? ((a - 32) * 5) / 9 : a - 273.15,
        o = v.to === "C" ? c : v.to === "F" ? (c * 9) / 5 + 32 : c + 273.15;
      if (c < -273.150001) throw Error("Below absolute zero.");
      return `${a} ${v.from === "K" ? "K" : "°" + v.from} = ${o.toFixed(2)} ${v.to === "K" ? "K" : "°" + v.to}`;
    }
    if (id === "bmi-calculator") {
      const w = n(v.weight),
        h = n(v.height) / 100,
        b = w / h ** 2;
      if (w <= 0 || h <= 0 || !Number.isFinite(b))
        throw Error("Enter positive weight and height.");
      return `BMI: ${b.toFixed(1)}\nCategory: ${b < 18.5 ? "Underweight" : b < 25 ? "Healthy range" : b < 30 ? "Overweight" : "Obesity range"}\n\nGeneral estimate, not medical advice.`;
    }
    if (id === "date-difference") {
      const a = date(v.start),
        b = date(v.end),
        d = Math.abs(b - a) / 864e5;
      return `Days: ${d}\nWeeks: ${(d / 7).toFixed(2)}\nHours: ${d * 24}`;
    }
    if (id === "age-calculator") return age(v.birth, v.at);
    if (id === "random-number-generator") {
      const min = Math.ceil(n(v.min)),
        max = Math.floor(n(v.max)),
        count = Math.min(1000, Math.max(1, n(v.count)));
      if (max < min || (v.unique && count > max - min + 1))
        throw Error("Invalid range or unique count.");
      const a = [];
      while (a.length < count) {
        const x = rand(min, max);
        if (!v.unique || !a.includes(x)) a.push(x);
      }
      return a.join("\n");
    }
    if (id === "loan-calculator") {
      const p = n(v.principal),
        r = n(v.rate) / 1200,
        m = Math.round(n(v.years) * 12),
        pay = r ? (p * r) / -Math.expm1(-m * Math.log1p(r)) : p / m;
      if (p <= 0 || m < 1 || r < 0 || !Number.isFinite(pay * m))
        throw Error("Check the loan amount, rate and term.");
      return `Monthly: ${money(pay)}\nTotal paid: ${money(pay * m)}\nInterest: ${money(pay * m - p)}`;
    }
    if (id === "tip-calculator") {
      const bill = n(v.bill),
        tax = (bill * n(v.tax)) / 100,
        tip = ((bill + tax) * n(v.tip)) / 100,
        total = bill + tax + tip,
        people = Math.max(1, Math.floor(n(v.people)));
      if (
        people !== n(v.people) ||
        bill < 0 ||
        n(v.tax) < 0 ||
        n(v.tip) < 0 ||
        !Number.isFinite(total)
      )
        throw Error(
          "Use nonnegative amounts and a positive whole number of people.",
        );
      return `Tax: ${money(tax)}\nTip: ${money(tip)}\nTotal: ${money(total)}\nPer person: ${money(total / people)}`;
    }
    if (id === "password-generator") {
      let chars = "abcdefghijklmnopqrstuvwxyz";
      if (v.uppercase) chars += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      if (v.numbers) chars += "0123456789";
      if (v.symbols) chars += "!@#$%^&*_-+=?";
      return Array.from(
        { length: Math.min(128, Math.max(6, n(v.length))) },
        () => chars[rand(0, chars.length - 1)],
      ).join("");
    }
    if (id === "password-strength-checker") return strength(v.input);
    if (id === "file-checksum") {
      if (!v.file) throw Error("Choose a file.");
      if (v.file.size > 100 * 1024 ** 2) throw Error("File limit is 100 MB.");
      const b = await crypto.subtle.digest(
        "SHA-256",
        await v.file.arrayBuffer(),
      );
      return `File: ${v.file.name}\nSize: ${v.file.size} bytes\nSHA-256:\n${[...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
    }
    if (id === "cron-explainer") return cron(v.input);
    if (id === "subnet-calculator") return subnet(v.input);
    if (id === "csv-to-json") return JSON.stringify(csv(v.input), null, 2);
    if (id === "json-to-csv") return jsonCsv(JSON.parse(v.input));
    if (id === "markdown-preview")
      return {
        text: "Safe preview rendered below.",
        preview: markdown(v.input),
      };
    if (id === "meta-tag-generator")
      return `<title>${esc(v.title)}</title>\n<meta name="description" content="${esc(v.description)}">\n<link rel="canonical" href="${esc(v.url)}">\n<meta property="og:title" content="${esc(v.title)}">\n<meta property="og:description" content="${esc(v.description)}">\n<meta property="og:image" content="${esc(v.image)}">`;
    if (id === "favicon-generator") return favicon(v.file);
    throw Error("Tool unavailable.");
  }
  function cases(t, type) {
    const w = t
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    if (type === "upper" || type === "lower")
      return t[type === "upper" ? "toUpperCase" : "toLowerCase"]();
    if (type === "title")
      return w
        .map((x) => x[0].toUpperCase() + x.slice(1).toLowerCase())
        .join(" ");
    if (type === "sentence") {
      const s = w.join(" ").toLowerCase();
      return s ? s[0].toUpperCase() + s.slice(1) : "";
    }
    if (type === "camel")
      return w
        .map((x, i) =>
          i ? x[0].toUpperCase() + x.slice(1).toLowerCase() : x.toLowerCase(),
        )
        .join("");
    if (type === "pascal")
      return w
        .map((x) => x[0].toUpperCase() + x.slice(1).toLowerCase())
        .join("");
    return w.map((x) => x.toLowerCase()).join(type === "snake" ? "_" : "-");
  }
  function diff(a, b) {
    a = a.split(/\r?\n/);
    b = b.split(/\r?\n/);
    let out = [],
      changed = 0;
    for (let i = 0; i < Math.max(a.length, b.length); i++)
      if (a[i] === b[i]) out.push(`  ${a[i] || ""}`);
      else {
        changed++;
        if (a[i] !== undefined) out.push(`- ${a[i]}`);
        if (b[i] !== undefined) out.push(`+ ${b[i]}`);
      }
    return `Changed lines: ${changed}\n\n${out.join("\n")}`;
  }
  const words =
    "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua viverra mauris commodo quis imperdiet massa tincidunt".split(
      " ",
    );
  function lorem(kind, count) {
    const sentence = () => {
      const a = Array.from(
        { length: 12 },
        (_, i) => words[(i + rand(0, words.length - 1)) % words.length],
      ).join(" ");
      return a[0].toUpperCase() + a.slice(1) + ".";
    };
    return kind === "words"
      ? Array.from({ length: count }, (_, i) => words[i % words.length]).join(
          " ",
        )
      : kind === "sentences"
        ? Array.from({ length: count }, sentence).join(" ")
        : Array.from({ length: count }, () =>
            Array.from({ length: 5 }, sentence).join(" "),
          ).join("\n\n");
  }
  function calc(s) {
    const t = s.match(/\d*\.?\d+|[()+\-*/%^]/g);
    if (!t || t.join("") !== s.replace(/\s/g, ""))
      throw Error("Unsupported expression.");
    let i = 0;
    const E = () => {
        let x = T();
        while (/[+-]/.test(t[i])) {
          const o = t[i++],
            y = T();
          x = o === "+" ? x + y : x - y;
        }
        return x;
      },
      T = () => {
        let x = P();
        while (/[*/%]/.test(t[i])) {
          const o = t[i++],
            y = P();
          if (!y && o !== "*") throw Error("Division by zero.");
          x = o === "*" ? x * y : o === "/" ? x / y : x % y;
        }
        return x;
      },
      P = () => {
        let x = F();
        if (t[i] === "^") {
          i++;
          x = x ** P();
        }
        return x;
      },
      F = () => {
        if (t[i] === "-") {
          i++;
          return -F();
        }
        if (t[i] === "(") {
          i++;
          const x = E();
          if (t[i++] !== ")") throw Error("Missing parenthesis.");
          return x;
        }
        const x = Number(t[i++]);
        if (!Number.isFinite(x)) throw Error("Expected number.");
        return x;
      };
    const out = E();
    if (i !== t.length || !Number.isFinite(out))
      throw Error("Invalid expression.");
    return out;
  }
  function units(cat, value, from, to) {
    const maps = {
        length: {
          mm: 0.001,
          cm: 0.01,
          m: 1,
          km: 1000,
          in: 0.0254,
          ft: 0.3048,
          yd: 0.9144,
          mi: 1609.344,
        },
        weight: { mg: 1e-6, g: 0.001, kg: 1, oz: 0.0283495, lb: 0.453592 },
        volume: { ml: 0.001, l: 1, cup: 0.236588, pt: 0.473176, gal: 3.78541 },
      },
      m = maps[cat];
    if (!Object.hasOwn(m, from) || !Object.hasOwn(m, to))
      throw Error(`Supported: ${Object.keys(m).join(", ")}`);
    return `${value} ${from} = ${(value * m[from]) / m[to]} ${to}`;
  }
  function date(s) {
    const d = new Date(s + "T00:00:00Z");
    if (isNaN(d)) throw Error("Invalid date.");
    return d;
  }
  function age(b, a) {
    b = date(b);
    a = date(a);
    if (a < b) throw Error("End date must follow birth date.");
    let months =
      (a.getUTCFullYear() - b.getUTCFullYear()) * 12 +
      a.getUTCMonth() -
      b.getUTCMonth();
    function anniversary(offset) {
      const end = new Date(b);
      end.setUTCMonth(b.getUTCMonth() + offset + 1, 0);
      end.setUTCDate(Math.min(end.getUTCDate(), b.getUTCDate()));
      return end;
    }
    if (anniversary(months) > a) months--;
    const y = Math.floor(months / 12),
      m = months % 12,
      d = (a - anniversary(months)) / 864e5;
    return `${y} years, ${m} months, ${d} days\nTotal days: ${Math.floor((a - b) / 864e5)}`;
  }
  const money = (x) =>
    new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
    }).format(x);
  function strength(p) {
    if (!p) return "Enter a password.";
    let s = 0,
      n = [];
    if (p.length >= 12) s += 2;
    else n.push("Use 12+ characters");
    if (p.length >= 18) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    else n.push("Mix letter cases");
    if (/\d/.test(p)) s++;
    else n.push("Add numbers");
    if (/[^\w\s]/.test(p)) s++;
    else n.push("Add symbols");
    return `Rating: ${s >= 6 ? "Strong" : s >= 4 ? "Good" : s >= 2 ? "Weak" : "Very weak"}\nLength: ${p.length}\nUnique characters: ${new Set(p).size}\n${n.length ? "Suggestions:\n- " + n.join("\n- ") : "No obvious structural issues."}`;
  }
  function cron(s) {
    const p = s.trim().split(/\s+/);
    if (p.length !== 5) throw Error("Use five cron fields.");
    p.forEach((part, i) => {
      const low = [0, 0, 1, 1, 0][i],
        high = [59, 23, 31, 12, 7][i];
      for (const segment of part.split(",")) {
        const match = /^(\*|\d+)(?:-(\d+))?(?:\/([1-9]\d*))?$/.exec(segment);
        if (
          !match ||
          (match[1] === "*"
            ? !!match[2]
            : +match[1] < low ||
              +match[1] > high ||
              +match[2] < +match[1] ||
              +match[2] > high)
        )
          throw Error("Use valid numeric cron ranges or * in each field.");
      }
    });
    const name = ["minute", "hour", "day", "month", "weekday"],
      d = (x, n) =>
        x === "*"
          ? `every ${n}`
          : x.startsWith("*/")
            ? `every ${x.slice(2)} ${n}s`
            : `${n} ${x}`;
    return `Runs at ${p.map((x, i) => d(x, name[i])).join(", ")}.\nTimezone and edge behavior depend on your cron service.`;
  }
  function subnet(s) {
    const m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d|[12]\d|3[0-2])$/);
    if (!m) throw Error("Use IPv4/CIDR format.");
    const o = m[1].split(".").map(Number),
      p = +m[2];
    if (o.some((x) => x > 255)) throw Error("Invalid octet.");
    const ip = o.reduce((a, x) => ((a << 8) | x) >>> 0, 0),
      mask = p ? (0xffffffff << (32 - p)) >>> 0 : 0,
      net = ip & (mask >>> 0),
      bc = net | (~mask >>> 0),
      to = (x) => [24, 16, 8, 0].map((s) => (x >>> s) & 255).join("."),
      hosts = p >= 31 ? 2 ** (32 - p) : 2 ** (32 - p) - 2;
    return `Mask: ${to(mask)}\nNetwork: ${to(net)}\nBroadcast: ${to(bc)}\nFirst host: ${to(p >= 31 ? net : net + 1)}\nLast host: ${to(p >= 31 ? bc : bc - 1)}\nUsable hosts: ${hosts}`;
  }
  function csv(text) {
    let rows = [],
      row = [],
      cell = "",
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (q && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = !q;
      } else if (c === "," && !q) {
        row.push(cell);
        cell = "";
      } else if (/[\r\n]/.test(c) && !q) {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else cell += c;
    }
    if (cell || row.length) {
      row.push(cell);
      rows.push(row);
    }
    if (q || rows.length < 2) throw Error("CSV needs a header and data rows.");
    const h = rows.shift();
    return rows
      .filter((r) => r.some(Boolean))
      .map((r) => Object.fromEntries(h.map((x, i) => [x, r[i] || ""])));
  }
  function jsonCsv(a) {
    if (
      !Array.isArray(a) ||
      !a.length ||
      a.some((x) => !x || typeof x !== "object" || Array.isArray(x))
    )
      throw Error("Use a non-empty object array.");
    const h = [...new Set(a.flatMap(Object.keys))],
      q = (x) => {
        x =
          x == null
            ? ""
            : typeof x === "object"
              ? JSON.stringify(x)
              : String(x);
        return /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
      };
    if (h.length * a.length > 500000) throw Error("Too many CSV cells.");
    return [
      h.map(q).join(","),
      ...a.map((r) =>
        h.map((k) => q(Object.hasOwn(r, k) ? r[k] : null)).join(","),
      ),
    ].join("\n");
  }
  function markdown(s) {
    return esc(s)
      .replace(/^### (.+)$/gm, "<h3>$1</h3>")
      .replace(/^## (.+)$/gm, "<h2>$1</h2>")
      .replace(/^# (.+)$/gm, "<h1>$1</h1>")
      .replace(/^[-*] (.+)$/gm, "<li>$1</li>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\n/g, "<br>");
  }
  function favicon(file) {
    return new Promise((ok, no) => {
      if (
        !file ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 12 * 1024 ** 2
      )
        return no(Error("Choose an image file."));
      const img = new Image(),
        url = URL.createObjectURL(file);
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = c.height = 192;
        const x = c.getContext("2d"),
          s = Math.min(192 / img.width, 192 / img.height),
          w = img.width * s,
          h = img.height * s;
        x.drawImage(img, (192 - w) / 2, (192 - h) / 2, w, h);
        const data = c.toDataURL("image/png");
        URL.revokeObjectURL(url);
        ok({
          text: "192px PNG generated. Select the preview to download.",
          preview: `<a href="${data}" download="favicon-192.png"><img src="${data}" width="192" height="192" alt="Generated favicon"><br>Download favicon</a>`,
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        no(Error("Could not decode image."));
      };
      img.src = url;
    });
  }
  if (document.body.dataset.page === "hub") hub();
  else {
    const id = location.pathname
        .replace(/index\.html$/, "")
        .split("/")
        .filter(Boolean)
        .pop(),
      tool = byId.get(id);
    tool ? page(tool) : hub();
  }
})();
