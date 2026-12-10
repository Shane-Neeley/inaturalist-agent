const choices = document.querySelectorAll(".choices button");
for (const choice of choices) {
  choice.addEventListener("click", () => {
    for (const button of choices) {
      const selected = button === choice;
      button.setAttribute("aria-pressed", String(selected));
      document.getElementById(button.dataset.panel).hidden = !selected;
    }
  });
}
const dialog = document.querySelector("dialog");
const video = dialog.querySelector("video");
document.getElementById("watch").addEventListener("click", (event) => {
  if (!dialog.showModal) return;
  event.preventDefault();
  dialog.showModal();
  video.play().catch(() => {}); // Native controls remain available when playback requires a tap.
});
document
  .getElementById("close")
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => video.pause());
