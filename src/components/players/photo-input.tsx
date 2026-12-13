"use client";

import { useRef, useState } from "react";
import { Camera, Trash2, UserRound } from "lucide-react";
import { getPhotoUploadSignature } from "@/app/actions/players";
import { Avatar } from "../avatar";

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Uploads straight from the browser to Cloudinary with a server-made signature,
 * then puts the result in hidden inputs (photoUrl / photoPublicId) for the form.
 */
export function PhotoInput({
  name,
  initialUrl,
  initialPublicId,
  enabled,
}: {
  name: string;
  initialUrl?: string | null;
  initialPublicId?: string | null;
  enabled: boolean;
}) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [publicId, setPublicId] = useState(initialPublicId ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > MAX_BYTES) return setError("That image is over 10 MB.");

    const sig = await getPhotoUploadSignature();
    if (!sig.ok) return setError(sig.message);

    const body = new FormData();
    body.append("file", file);
    body.append("api_key", sig.apiKey);
    body.append("timestamp", String(sig.timestamp));
    body.append("signature", sig.signature);
    body.append("folder", sig.folder);
    body.append("transformation", sig.transformation);
    body.append("allowed_formats", sig.allowed_formats);

    setProgress(0);
    // XHR (not fetch) so we can show upload progress.
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && res.secure_url) {
          setUrl(res.secure_url);
          setPublicId(res.public_id);
        } else setError(res.error?.message ?? "Upload failed.");
      } catch {
        setError("Upload failed.");
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("Upload failed. Check your connection.");
    };
    xhr.send(body);
  }

  return (
    <div className="flex items-center gap-3">
      {enabled && (
        <>
          <input type="hidden" name="photoUrl" value={url} />
          <input type="hidden" name="photoPublicId" value={publicId} />
        </>
      )}
      <div className="relative">
        {url ? (
          <Avatar name={name || "?"} photoUrl={url} size={64} />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-dashed border-zinc-700 text-zinc-600">
            <UserRound className="h-7 w-7" />
          </span>
        )}
        {progress !== null && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/60 text-xs font-bold">{progress}%</span>
        )}
      </div>
      {enabled ? (
        <div className="space-y-1">
          <div className="flex gap-2">
            <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => fileRef.current?.click()} disabled={progress !== null}>
              <Camera className="h-4 w-4" /> {url ? "Change photo" : "Add photo"}
            </button>
            {url && (
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => {
                  setUrl("");
                  setPublicId("");
                }}
                aria-label="Remove photo"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          {error ? <p className="text-xs text-red-400">{error}</p> : <p className="text-xs text-zinc-500">JPG, PNG or WebP, up to 10 MB.</p>}
        </div>
      ) : (
        <p className="text-xs text-zinc-500">Add your Cloudinary keys to .env and restart to enable photos.</p>
      )}
    </div>
  );
}
