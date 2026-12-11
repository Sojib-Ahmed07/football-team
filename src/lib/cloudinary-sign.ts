import { createHash } from "node:crypto";

/**
 * Cloudinary request signature: sort the params, join as a=1&b=2,
 * append the API secret and SHA-1 it. (file, api_key, resource_type and
 * cloud_name are never part of the signature.)
 */
export function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== "" && params[k] !== undefined && params[k] !== null)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}
