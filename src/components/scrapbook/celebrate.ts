export function celebrate(symbol = "♥", count = 10) {
  if (
    document.documentElement.classList.contains("still") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  for (let i = 0; i < count; i++) {
    const petal = document.createElement("span");
    petal.setAttribute("aria-hidden", "true");
    petal.className = "petal";
    petal.textContent = symbol;
    petal.style.left = 10 + 80 * Math.random() + "vw";
    petal.style.color = i % 2 ? "var(--primary)" : "var(--primary-pink)";
    document.body.append(petal);
    petal.animate(
      [
        { transform: "translateY(0) rotate(-20deg)", opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { transform: "translateY(-36vh) rotate(28deg)", opacity: 0 },
      ],
      { duration: 900, delay: i * 45 },
    ).onfinish = () => petal.remove();
  }
}
