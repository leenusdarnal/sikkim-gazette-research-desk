import type { RequestHandler } from "./$types";
import { handleGazetteListRequest } from "#lib/gazette-api.js";
import { departments, classifications } from "#lib/gazette-options.ts";

const allowedDepartments = departments.map((department) => department.id);
const allowedClassifications = classifications.map(
  (classification) => classification.id,
);

export const GET: RequestHandler = ({ url, fetch }) =>
  handleGazetteListRequest({
    url,
    fetchImpl: fetch,
    allowedDepartments,
    allowedClassifications,
  });
