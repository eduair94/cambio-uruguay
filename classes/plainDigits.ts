/**
 * Digits written with other characters, back as digits: keycap emojis («0️⃣9️⃣»), the mathematical
 * alphabets («𝟎𝟗», «𝟬𝟵») and full-width forms («０９»). Everything else stays as it was, so an emoji
 * that is not a digit keeps its presentation.
 */
export function plainDigits(text: string): string {
  return text
    .replace(/([0-9])\uFE0F?\u20E3/g, "$1")
    .replace(/[\u{1D7CE}-\u{1D7FF}\uFF10-\uFF19]/gu, (digit) => digit.normalize("NFKC"));
}
