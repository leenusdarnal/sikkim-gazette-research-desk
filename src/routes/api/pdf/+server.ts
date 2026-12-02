import type { RequestHandler } from "./$types";
import { handlePdfProxyRequest } from "#lib/pdf-api.js";

export const GET: RequestHandler = ({ url, request, fetch }) =>
  handlePdfProxyRequest({
    url,
    request,
    fetchImpl: fetch,
  });
