/**
 * Estimates the token count of a given text.
 * This is a heuristic approximation; actual token counts may vary by model.
 * A common approximation is word count or character count / 4.
 * For simplicity and display purposes, this uses word count.
 * @param text The input text string.
 * @returns An estimated number of tokens.
 */
export const estimateTokens = (text: string): number => {
  if (!text) return 0;
  // A simple word count as a heuristic for token estimation
  const words = text.split(/\s+/).filter(word => word.length > 0);
  return words.length;
};
