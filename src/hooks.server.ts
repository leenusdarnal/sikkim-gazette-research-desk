import type { Handle } from "@sveltejs/kit/hooks";
import { withSecurityHeaders } from "#lib/security-headers.js";

export const handle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  return withSecurityHeaders(response, {
    secure: event.url.protocol === "https:",
  });
};
