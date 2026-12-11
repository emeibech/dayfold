/**
 * Maximum trimmed sentence length in UTF-16 code units. If the limit changes,
 * update the database's separate length check on `diary.entries.sentence` as
 * well; PostgreSQL counts characters rather than UTF-16 code units.
 */
export const sentenceMaxLength = 500;

const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });

/**
 * Validates diary entry text after trimming surrounding whitespace. A single
 * word or an unpunctuated fragment is valid; sentence boundaries are detected
 * using English conventions, not by checking grammar.
 *
 * Returns `{ sentence }` with the trimmed text, or `{ error }` with a message
 * suitable for display if the text is empty, exceeds {@link sentenceMaxLength},
 * contains an internal CR, LF, U+2028 or U+2029, or has multiple sentence segments.
 */
export function validateSentence(text: string) {
  const sentence = text.trim();

  if (!sentence) return { error: "Write a sentence or even a single word." } as const;
  if (sentence.length > sentenceMaxLength) {
    return { error: `Keep your sentence to ${sentenceMaxLength} characters.` } as const;
  }
  if (/[\r\n\u2028\u2029]/u.test(sentence)) {
    return { error: "Keep your sentence on one line." } as const;
  }

  // Keep common titles before names and runs of dots from creating false
  // sentence boundaries. These substitutions don't change the returned text.
  const forSegmentation = sentence
    .replace(/\b(Dr|Mr|Mrs|Ms|Mx|Prof|Sr|Jr|St)\.(?=\s+[A-Z])/gu, "$1")
    .replace(/\.{3,}/gu, "…");
  const segments = sentenceSegmenter.segment(forSegmentation)[Symbol.iterator]();
  segments.next();
  if (!segments.next().done) {
    return { error: "Keep one sentence here and save the rest for a longer note." } as const;
  }

  return { sentence } as const;
}