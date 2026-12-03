/** "Okul sınıfı CO₂ göstergesi" -> "okul-sinifi-co2-gostergesi" (max 60 characters). */
export function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}
