/** Regional indicator flag emoji from ISO country code */
export function countryFlag(code: string | null | undefined) {
  if (!code || code.length !== 2) return "🌐";
  const c = code.toUpperCase();
  return String.fromCodePoint(
    ...[...c].map((ch) => 127397 + ch.charCodeAt(0))
  );
}

/**
 * Clean display: "India 🇮🇳" — never "India IN IN".
 */
export function formatPlace(
  country: string | null | undefined,
  countryName: string | null | undefined
): { label: string; flag: string; code: string | null } {
  const code =
    country && /^[a-z]{2}$/i.test(country.trim())
      ? country.trim().toUpperCase()
      : null;

  let label = (countryName || "").trim();

  if (code && label) {
    // Strip trailing "IN", "(IN)", "· IN", etc.
    label = label
      .replace(new RegExp(`(?:\\s*[·•,\\-–—]?\\s*\\(?${code}\\)?\\s*)+$`, "i"), "")
      .trim();
    if (label.toUpperCase() === code) label = "";
  }

  if (!label) label = code || "somewhere";

  return { label, flag: countryFlag(code), code };
}
