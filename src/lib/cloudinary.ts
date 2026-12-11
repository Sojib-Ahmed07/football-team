import "server-only";
import { signCloudinaryParams } from "./cloudinary-sign";

/**
 * Cloudinary config. Set either CLOUDINARY_URL (cloudinary://KEY:SECRET@CLOUD_NAME,
 * as shown on the Cloudinary dashboard) or the three separate variables.
 */
function config() {
  const url = process.env.CLOUDINARY_URL;
  if (url) {
    const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url.trim());
    if (m) return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] };
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
  return null;
}

export const PHOTO_FOLDER = process.env.CLOUDINARY_FOLDER || "football-team/players";
/** Stored images are limited to 800×800 (incoming transformation). */
const INCOMING_TRANSFORMATION = "c_limit,w_800,h_800";
const ALLOWED_FORMATS = "jpg,jpeg,png,webp,heic,heif,gif,avif";

export function cloudinaryEnabled() {
  return config() !== null;
}

export function createUploadSignature() {
  const c = config();
  if (!c) return null;
  const params = {
    allowed_formats: ALLOWED_FORMATS,
    folder: PHOTO_FOLDER,
    timestamp: Math.floor(Date.now() / 1000),
    transformation: INCOMING_TRANSFORMATION,
  };
  return {
    cloudName: c.cloudName,
    apiKey: c.apiKey,
    ...params,
    signature: signCloudinaryParams(params, c.apiSecret),
  };
}

/** Only accept photos uploaded to our own cloud + folder. */
export function isOwnPhoto(url: string, publicId: string) {
  const c = config();
  if (!c) return false;
  return url.startsWith(`https://res.cloudinary.com/${c.cloudName}/image/upload/`) && publicId.startsWith(`${PHOTO_FOLDER}/`);
}

/** Delete an image. Best effort: a failure here never breaks saving the player. */
export async function destroyPhoto(publicId: string | null | undefined) {
  const c = config();
  if (!c || !publicId) return;
  const timestamp = Math.floor(Date.now() / 1000);
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: c.apiKey,
    signature: signCloudinaryParams({ public_id: publicId, timestamp }, c.apiSecret),
  });
  try {
    await fetch(`https://api.cloudinary.com/v1_1/${c.cloudName}/image/destroy`, { method: "POST", body });
  } catch (e) {
    console.warn("Cloudinary destroy failed", e);
  }
}
