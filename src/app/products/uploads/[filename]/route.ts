import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  isSafeUploadFilename,
  PRODUCT_UPLOAD_RELATIVE_DIR,
} from "@/lib/productImageUpload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function uploadsDir(): string {
  const fromEnv = process.env.PRODUCT_UPLOAD_DIR?.trim();
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), "public", ...PRODUCT_UPLOAD_RELATIVE_DIR.split("/"));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!isSafeUploadFilename(filename)) {
    return new Response("Not found", { status: 404 });
  }

  const dest = path.join(uploadsDir(), filename);
  try {
    const info = await stat(dest);
    if (!info.isFile()) {
      return new Response("Not found", { status: 404 });
    }
    const body = await readFile(dest);
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(body.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
