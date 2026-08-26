import * as exifr from "exifr";

export type ExtractedField = { category: string; key: string; value: string | number | boolean; dataType: string };

const GPS_KEYS = /^(latitude|longitude|gps|altitude|direction)/i;
const CAMERA_KEYS = /^(make|model|lens|focal|aperture|fnumber|iso|exposure|flash|metering|whitebalance)/i;
const DATE_KEYS = /(date|time)/i;
const IMAGE_KEYS = /(width|height|orientation|colorspace|resolution|compression|bits|pixel)/i;

function categoryFor(key: string) {
  if (GPS_KEYS.test(key)) return "Location";
  if (CAMERA_KEYS.test(key)) return "Camera";
  if (DATE_KEYS.test(key)) return "Capture";
  if (IMAGE_KEYS.test(key)) return "Image";
  if (/software|artist|copyright/i.test(key)) return "Software";
  return "EXIF";
}

function readable(value: unknown): string | number | boolean | null {
  if (value instanceof Date) return value.toISOString();
  if (["string", "number", "boolean"].includes(typeof value)) return value as string | number | boolean;
  if (Array.isArray(value)) return value.map(readable).filter((x) => x !== null).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return null;
}

export async function extractMetadata(buffer: Buffer): Promise<ExtractedField[]> {
  let raw: Record<string, unknown> = {};
  try {
    raw = (await exifr.parse(buffer, { tiff: true, exif: true, gps: true, xmp: true, iptc: true })) ?? {};
  } catch {
    // Some HEIC encoders omit or arrange EXIF blocks differently. The file can
    // still be stored and analyzed using Cloudinary's technical properties.
  }
  return Object.entries(raw).flatMap(([key, rawValue]) => {
    const value = readable(rawValue);
    return value === null
      ? []
      : [{ category: categoryFor(key), key, value, dataType: DATE_KEYS.test(key) ? "Date" : typeof value }];
  });
}
