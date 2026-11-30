(() => {
  const headings = [...document.querySelectorAll("h2")].map((h) => h.textContent.trim());
  return JSON.stringify({
    customSection: headings.includes("Мои карточки"),
    lastHeadings: headings.slice(-4),
    cards: document.querySelectorAll(".spell-card").length,
  });
})()
