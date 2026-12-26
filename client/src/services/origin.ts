const configured = import.meta.env.VITE_API_ORIGIN?.trim();
const split = import.meta.env.MODE === "vercel";
export const awaitingBackend = split && !configured;
export const apiOrigin = configured
  ? new URL(configured).origin
  : location.origin;
if (
  configured &&
  !apiOrigin.startsWith("https://") &&
  !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(apiOrigin)
) {
  throw new Error("The public backend requires HTTPS");
}
