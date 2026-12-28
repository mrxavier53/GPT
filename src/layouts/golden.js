import { bindProjects } from "./projects.js";

function filter(games) {
  for (const item of document.querySelectorAll("li[data-type]"))
    item.hidden = games && item.dataset.type !== "game";
}
bindProjects(() => filter(true));
addEventListener("hashchange", () => { if (location.hash !== "#games") filter(false); });
