import { demoMode } from "./features";
import { request } from "./request";
import { backendApi } from "./backend-api";
import { invalidateResourceCache } from "./resource-cache";

export async function api(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const data = await (demoMode ? request(path, options) : backendApi(path, options));
  if (method !== "GET") {
    invalidateResourceCache(path);
  }
  if (["/auth/login", "/auth/me", "/auth/logout"].includes(path)) {
    window.dispatchEvent(new CustomEvent("museum:session", { detail: data }));
  }
  if (["/auth/login", "/auth/logout"].includes(path)) {
    window.dispatchEvent(new Event("museum:auth-changed"));
  }
  return data;
}
