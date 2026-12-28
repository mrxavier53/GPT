export function bindProjects(showGames) {
  function navigate() {
    if (location.hash !== "#games") return;
    showGames();
    document.getElementById("projects").scrollIntoView();
  }
  addEventListener("hashchange", navigate);
  navigate();
}
