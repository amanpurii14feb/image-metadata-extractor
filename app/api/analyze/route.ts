import { z } from "zod";
import { fileTypeFromBuffer } from "file-type";
import { fail, ok } from "@/lib/api";
import { uploadImage, deleteImage } from "@/lib/cloudinary";
import { db, getDemoUser } from "@/lib/db";
import { extractMetadata } from "@/lib/metadata/extractor";
import { assessPrivacy } from "@/lib/metadata/privacy";
import { RiskLevel } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_SIZE = 25 * 1024 * 1024;
const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/tiff"]);
const filenameSchema = z.string().min(1).max(255).transform((name) => name.replace(/[^a-zA-Z0-9._-]/g, "_"));

export async function POST(request: Request) {
  let uploadedPublicId: string | undefined;
  let stage = "validating upload";
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Image file is required", 422);
    if (file.size <= 0 || file.size > MAX_SIZE) return fail("Image must be between 1 byte and 25 MB", 413);

    const fileName = filenameSchema.parse(file.name);
    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = await fileTypeFromBuffer(buffer);
    if (!detected || !allowed.has(detected.mime)) return fail("File content is not a supported image", 415);

    stage = "extracting metadata";
    const fields = await extractMetadata(buffer);
    stage = "uploading to Cloudinary";
    const uploaded = await uploadImage(buffer, fileName);
    uploadedPublicId = uploaded.public_id;
    stage = "connecting to database";
    const user = (await getCurrentUser()) ?? (await getDemoUser());

    const metadataObject = Object.fromEntries(fields.map((field) => [field.key, field.value]));
    const privacy = assessPrivacy(metadataObject);
    const latitude = fields.find((field) => field.key.toLowerCase() === "latitude")?.value;
    const longitude = fields.find((field) => field.key.toLowerCase() === "longitude")?.value;

    stage = "saving analysis";
    const analysis = await db.analysis.create({
      data: {
        userId: user.id,
        fileName,
        mimeType: detected.mime,
        fileSize: file.size,
        width: uploaded.width,
        height: uploaded.height,
        metadataCount: fields.length,
        riskLevel: privacy.level as RiskLevel,
        storageKey: uploaded.public_id,
        metadata: {
          create: fields.map((field) => ({
            category: field.category,
            key: field.key,
            value: field.value,
            dataType: field.dataType,
          })),
        },
        ...(typeof latitude === "number" && typeof longitude === "number"
          ? { gps: { create: { latitude, longitude } } }
          : {}),
      },
      select: { id: true },
    });

    return ok({ id: analysis.id, status: "completed", metadataCount: fields.length }, 201);
  } catch (error) {
    if (uploadedPublicId) await deleteImage(uploadedPublicId).catch(() => undefined);
    const message = error instanceof z.ZodError
      ? error.issues[0]?.message
      : error instanceof Error
        ? error.message
        : typeof error === "object" && error && "message" in error
          ? String(error.message)
          : "Unknown server error";
    console.error(`Analysis failed while ${stage}:`, message);
    const safeMessage = /missing permissions|actions=.*create/i.test(message)
      ? "Cloudinary API key does not have upload permission. Enable the create/upload permission or use an unrestricted API key."
      : /api.?key|cloudinary|credential|auth/i.test(message)
      ? "Cloudinary credentials were rejected. Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET."
      : /database|connect|postgres|P10/i.test(message)
        ? "Database connection failed. Check DATABASE_URL and Neon status."
        : `Failed while ${stage}: ${message}`;
    return fail(safeMessage, 500);
  }
}
