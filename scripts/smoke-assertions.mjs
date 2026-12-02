/**
 * Check that a response satisfies the first 1 KiB byte-range contract.
 *
 * @param {string | null} contentRange
 * @param {number} byteLength
 * @returns {boolean}
 */
export function isValidInitialByteRange(contentRange, byteLength) {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(contentRange ?? "");
  if (!match || !Number.isSafeInteger(byteLength) || byteLength <= 0) {
    return false;
  }

  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);

  return (
    start === 0 &&
    end >= start &&
    end < 1024 &&
    total > end &&
    byteLength === end - start + 1
  );
}

/**
 * Check whether a CSP directive contains an exact source token.
 *
 * @param {string} policy
 * @param {string} name
 * @param {string} value
 * @returns {boolean}
 */
export function hasCspDirectiveValue(policy, name, value) {
  const directive = policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));

  return Boolean(directive?.split(/\s+/).slice(1).includes(value));
}
