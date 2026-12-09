/** The number of years a years must-have asks for: the number next to "years" or "năm" ("Top 3 banks, 5 years" gives 5), else null. */
export function yearsNeeded(text: string): string | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(?:\+\s*)?(?:or more\s+|trở lên\s+)?(?:years?|yrs?|năm)\b/i);
  return m ? m[1] : null;
}
