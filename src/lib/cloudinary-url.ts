/** Insert a delivery transformation into a Cloudinary URL (after /upload/). Safe in the browser. */
export function cloudinaryTransform(url: string, transformation: string) {
  return url.includes("/upload/") ? url.replace("/upload/", `/upload/${transformation}/`) : url;
}
