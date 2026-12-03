(() => {
  const player = document.getElementById("manual-player");
  const chapters = Array.from(document.querySelectorAll("[data-guide-time]"));
  let requestedStart = null;
  function highlight() {
    const time = player.currentTime;
    const active = chapters.filter(link => Number(link.dataset.guideTime) <= time).pop();
    for (const link of chapters) {
      if (link === active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }
  function seek() {
    if (requestedStart !== null && player.readyState >= 1) {
      player.currentTime = requestedStart;
      requestedStart = null;
    }
  }
  for (const link of chapters) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || player.error || !player.canPlayType("video/mp4")) return;
      event.preventDefault();
      requestedStart = Number(link.dataset.guideTime);
      seek();
      player.play().catch(() => { /* Native controls remain available if autoplay is restricted. */ });
      const bounds = player.getBoundingClientRect();
      if (bounds.top < 76 || bounds.bottom > window.innerHeight) player.scrollIntoView({block:"center"});
    });
  }
  player.addEventListener("loadedmetadata", seek);
  player.addEventListener("timeupdate", highlight);
  player.addEventListener("seeked", highlight);
  highlight();
})();
