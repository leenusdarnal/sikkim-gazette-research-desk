/**
 * Validate the Vercel Cron/administrative bearer token.
 * Empty secrets and malformed authorization headers are always rejected.
 *
 * @param {string | null} authorization
 * @param {unknown} configuredSecret
 */
export function isAuthorizedCronRequest(authorization, configuredSecret) {
  if (
    typeof configuredSecret !== "string" ||
    configuredSecret.length < 32 ||
    configuredSecret.length > 512 ||
    typeof authorization !== "string"
  ) {
    return false;
  }

  const prefix = "Bearer ";
  if (!authorization.startsWith(prefix)) return false;
  const supplied = authorization.slice(prefix.length);
  if (supplied.length !== configuredSecret.length) return false;

  let difference = 0;
  for (let index = 0; index < configuredSecret.length; index += 1) {
    difference |=
      supplied.charCodeAt(index) ^ configuredSecret.charCodeAt(index);
  }
  return difference === 0;
}
