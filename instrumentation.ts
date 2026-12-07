import type { Instrumentation } from "next";
import { logEvent } from "./lib/diagnostics";

export const onRequestError: Instrumentation.onRequestError = (_error, _request, context) => {
  logEvent("error", "request-error", { route: context.routePath, reason: context.routeType });
};
