import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export async function uploadImage(buffer: Buffer, filename: string): Promise<UploadApiResponse> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary credentials are not configured");

  const timestamp = Math.floor(Date.now() / 1000);
  const signed = {
    filename_override: filename,
    folder: "metascope/originals",
    timestamp,
    type: "authenticated",
    unique_filename: true,
    use_filename: true,
  };
  const signature = cloudinary.utils.api_sign_request(signed, apiSecret);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)]), filename);
  form.append("api_key", apiKey);
  form.append("signature", signature);
  for (const [key, value] of Object.entries(signed)) form.append(key, String(value));

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(90_000),
  });
  const result = await response.json() as UploadApiResponse & { error?: { message?: string } };
  if (!response.ok) throw new Error(result.error?.message || `Cloudinary upload failed (${response.status})`);
  return result;
}

export async function deleteImage(publicId: string) {
  await cloudinary.uploader.destroy(publicId, { type: "authenticated", invalidate: true });
}

export function getImageUrl(publicId: string) {
  return cloudinary.url(publicId, {
    type: "authenticated",
    sign_url: true,
    secure: true,
    transformation: [{ quality: "auto", fetch_format: "auto" }],
  });
}
