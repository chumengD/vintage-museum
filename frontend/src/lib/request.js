import { getLocale, translate } from "./i18n";

export async function request(path, options = {}) {
  const locale = getLocale();
  const multipart = options.body instanceof FormData;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      credentials: "include",
      ...options,
      headers: {
        "X-App-Request": "museum-web",
        ...(options.body && !multipart ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      body: multipart ? options.body : options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(translate(locale, "error.network"), { cause: error });
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const fields = Object.values(data.fieldErrors || {});
    const statusKey = [401, 403, 409, 429, 500, 502].includes(response.status)
      ? `error.${response.status}`
      : "error.generic";
    const error = new Error(
      fields.length ? fields.join("；") : data.message || translate(locale, statusKey),
    );
    error.status = response.status;
    error.code = data.code;
    error.fieldErrors = data.fieldErrors;
    error.details = data.details;
    if (response.status === 401 && !path.startsWith("/auth/"))
      window.dispatchEvent(new Event("museum:unauthorized"));
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
