import { isIP } from "node:net";

/** We always overwrite this header, so a client cannot choose its value. */
export const CLIENT_ADDRESS_HEADER = "x-client-address";

/**
 * The last `X-Forwarded-For` entry is the one the load balancer adds. Earlier ones come from the
 * client. Without a proxy (local development) everyone shares one address.
 */
export function clientAddress(headers: Headers): string {
  const last = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  return isIP(last) ? last : "127.0.0.1";
}
