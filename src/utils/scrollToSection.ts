/**
 * Scroll the page to a landing section by id.
 *
 * Prefers smooth scrolling, then checks shortly after whether the viewport
 * really started moving. Some embedded webviews, remote desktops and
 * reduced-motion setups suppress animated scrolls entirely, so without the
 * fallback the nav buttons would look broken instead of jumping instantly.
 */
export function scrollToSection(sectionId: string) {
  const target = document.getElementById(sectionId);
  if (!target) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const startY = window.scrollY;
  // Mirror CSS `scroll-margin-top` so the sticky header never covers a heading.
  const scrollMarginTop =
    Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const top = Math.max(
    0,
    target.getBoundingClientRect().top + startY - scrollMarginTop,
  );

  if (prefersReducedMotion) {
    window.scrollTo({ top, behavior: "instant" });
    return;
  }

  window.scrollTo({ top, behavior: "smooth" });

  window.setTimeout(() => {
    const moved = Math.abs(window.scrollY - startY) >= 2;
    const arrived = Math.abs(window.scrollY - top) < 2;
    if (!moved && !arrived) {
      window.scrollTo({ top, behavior: "instant" });
    }
  }, 400);
}
