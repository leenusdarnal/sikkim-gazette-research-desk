/**
 * Collapse repeated links to the same source PDF into one stable entry.
 * A primary-PDF relationship wins over secondary relationship labels; ties
 * are resolved lexically so database row order cannot change the result.
 *
 * @template {{ documentId: string; relationshipType: string; sourcePdfUrl: string }} T
 * @param {T[]} documents
 * @returns {T[]}
 */
export function uniqueArchiveSourceDocuments(documents) {
  const ordered = [...documents].sort((left, right) => {
    const leftRank = left.relationshipType === "primary_pdf" ? 0 : 1;
    const rightRank = right.relationshipType === "primary_pdf" ? 0 : 1;
    return (
      leftRank - rightRank ||
      left.relationshipType.localeCompare(right.relationshipType) ||
      left.sourcePdfUrl.localeCompare(right.sourcePdfUrl) ||
      left.documentId.localeCompare(right.documentId)
    );
  });
  const unique = new Map();

  for (const document of ordered) {
    if (!unique.has(document.documentId)) {
      unique.set(document.documentId, document);
    }
  }

  return [...unique.values()];
}
