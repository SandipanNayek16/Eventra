export function publicAppUrl(pathname: string) {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) throw new Error("EVENTRA app URL is not configured.");
  let base: URL;
  try {
    base = new URL(configured);
  } catch {
    throw new Error("EVENTRA app URL is invalid.");
  }
  if (
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/"
  )
    throw new Error("EVENTRA app URL must be a canonical origin.");

  const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
  const loopback = loopbackHosts.has(base.hostname.toLowerCase());
  if (base.protocol !== "https:") {
    if (base.protocol !== "http:" || !loopback)
      throw new Error("EVENTRA public URLs must use HTTPS.");
    const localProductionAllowed =
      process.env.NODE_ENV !== "production" ||
      process.env.EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS === "1";
    if (!localProductionAllowed)
      throw new Error("Enable the loopback ticket-test exception to use HTTP in production.");
  }
  if (!pathname.startsWith("/") || pathname.startsWith("//"))
    throw new Error("EVENTRA public link path is invalid.");
  return new URL(pathname, base.origin).toString();
}
