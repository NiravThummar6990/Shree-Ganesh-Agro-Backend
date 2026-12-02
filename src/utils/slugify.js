// "Premium Basmati Rice" -> "premium-basmati-rice"
export const slugify = (text = "") =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Returns a slug that is not used yet in the given Mongoose model.
export const uniqueSlug = async (Model, text, fallback = "item") => {
  const base = slugify(text) || fallback;
  let slug = base;
  let count = 1;

  while (await Model.exists({ Slug: slug })) {
    count += 1;
    slug = `${base}-${count}`;
  }

  return slug;
};  