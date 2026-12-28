const $ = selector => document.querySelector(selector);
const statusText = text => $("#status").textContent = text;
let csrf, expiry;

async function request(endpoint = "", data) {
  const options = {cache:"no-store", signal:AbortSignal.timeout(10000)};
  if (data) {
    options.method = endpoint === "/publish" ? "PUT" : "POST";
    options.headers = {"Content-Type":"application/json","X-Layout-Request":"local"};
    if (csrf) options.headers["X-CSRF-Token"] = csrf;
    options.body = JSON.stringify(data);
  }
  const response = await fetch("/api/layout"+endpoint,options);
  if (!response.ok) throw Object.assign(Error("Request failed"),{status:response.status});
  return response.json();
}

if ($("#login")) {
  $("#login").onsubmit = async event => {
    event.preventDefault();
    $("button").disabled = true;
    statusText("Signing in…");
    try {
      await request("/login",{password:$("#password").value});
      await request("/session");
      location.replace("/layout");
    } catch (error) {
      statusText(error.status === 429 ? "Too many attempts. Try again in a minute." : "Sign-in unsuccessful. Please try again.");
      $("button").disabled = false;
      $("#password").focus();
    } finally { $("#password").value = ""; }
  };
}
if ($("#save")) dashboard();
addEventListener("pageshow", event => { if (event.persisted) location.reload(); });

function dashboard() {
  const labels = {classic:"Classic",golden:"Golden"};
  const field = $("fieldset"), save = $("#save"), dialog = $("dialog");
  let published, pending;
  const selected = () => $("input:checked")?.value;
  function show(row, keep = false) {
    published = row;
    document.documentElement.dataset.layout = row.layout;
    $("#published").textContent = `${labels[row.layout]} · revision ${row.revision}`;
    if (!keep) $(`input[value=${row.layout}]`).checked = true;
    field.disabled = false;
    $("#refresh").hidden = true;
    choose();
  }
  function choose() {
    const id = selected();
    $("#selection").textContent = `Selected: ${labels[id]}` + (id === published.layout ? "" : " · Unsaved changes");
    $("#preview").href = "/layout/preview/"+id;
    save.disabled = field.disabled || id === published.layout;
  }
  function expired() {
    dialog.close();
    field.disabled = save.disabled = true;
    $("#preview").removeAttribute("href");
    $("#logout").textContent = "Sign in again";
    $("#logout").onclick = () => location.replace("/layout");
    statusText("Session expired. Sign in again to check the current layout.");
  }
  async function session() {
    const info = await request("/session");
    csrf = info.csrf;
    clearTimeout(expiry);
    expiry = setTimeout(expired,Math.max(0,info.expires-Date.now()));
  }
  async function refresh() {
    field.disabled = save.disabled = true;
    try {
      await session();
      const row = await request();
      show(row,!!pending);
      if (pending) {
        const applied = row.layout === pending.layout && row.revision === pending.revision+1;
        statusText(applied ? "Rechecked: selected layout is active locally." :
          "Rechecked current publication. Review the selection before retrying.");
        pending = null;
      } else statusText("");
    } catch (error) {
      if (error.status === 401) return expired();
      $("#refresh").hidden = false;
      statusText(pending ? "Save outcome unknown. Recheck before retrying." : "Local configuration unavailable. Saving disabled.");
    }
  }
  field.onchange = () => { choose(); statusText(""); };
  $("#refresh").onclick = refresh;
  $("#preview").onclick = () => statusText(`Previewing ${labels[selected()]} in a separate tab. No changes saved.`);
  save.onclick = () => {
    $("#confirm-text").textContent = `You are about to apply the ${labels[selected()]} homepage to this local application.`;
    dialog.showModal();
  };
  $("#cancel").onclick = () => dialog.close();
  $("#confirm").onclick = async () => {
    if (pending || save.disabled || !dialog.open) return;
    dialog.close();
    field.disabled = save.disabled = true;
    pending = {layout:selected(),revision:published.revision,operation:crypto.randomUUID(),confirmed:true};
    statusText("Saving locally…");
    try {
      const row = await request("/publish",pending);
      pending = null;
      show(row);
      statusText("Saved to this local application.");
      await session();
    } catch (error) {
      if (error.status === 401) return expired();
      await refresh();
      if (!field.disabled && error.status === 409) statusText("Another change was saved first. Review the current layout.");
      else if (!field.disabled && error.status && selected() !== published.layout)
        statusText("Save failed. Your selection has not been applied.");
    }
  };
  $("#logout").onclick = async () => {
    try {
      await request("/logout",{});
      location.replace("/layout");
    } catch (error) {
      if (error.status === 401) return expired();
      statusText("Could not confirm logout. Please retry.");
    }
  };
  refresh();
}
