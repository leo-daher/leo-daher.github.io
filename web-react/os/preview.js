const stage = document.querySelector("main");
const replay = document.querySelector("#replay");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function updateReplay() {
  replay.hidden = reduced.matches;
}

updateReplay();
reduced.addEventListener("change", updateReplay);
replay.addEventListener("click", () => {
  for (const animation of stage.getAnimations({ subtree: true })) {
    if (!(animation instanceof CSSAnimation)) continue;
    animation.currentTime = 0;
    animation.play();
  }
});
