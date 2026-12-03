/**
 * Remonte immédiatement en haut de page.
 * `html { scroll-behavior: smooth }` transforme window.scrollTo(0, 0) en animation :
 * pendant un changement de page, elle est interrompue quand le contenu change de hauteur
 * et la nouvelle page reste défilée vers le bas (écran vide sur mobile).
 */
export function scrollToTopNow() {
  const root = document.documentElement;
  const previous = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  /* Forcer le recalcul du style : sinon le navigateur lit encore « smooth » */
  getComputedStyle(root).scrollBehavior;
  window.scrollTo(0, 0);
  root.style.scrollBehavior = previous;
}
