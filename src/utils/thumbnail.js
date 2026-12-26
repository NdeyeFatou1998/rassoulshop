/**
 * Version réduite d'une photo hébergée sur Cloudinary (les originaux pèsent plusieurs Mo,
 * trop lourds pour des vignettes sur téléphone). Les autres adresses sont inchangées.
 */
export function thumbnail(url, width) {
  if (!url || !url.includes("res.cloudinary.com")) return url;
  return url.replace("/image/upload/", `/image/upload/c_limit,w_${width},q_auto,f_auto/`);
}
