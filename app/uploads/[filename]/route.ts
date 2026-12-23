import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

const contentTypes: Record<string, string> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  mov: "video/quicktime",
  mp4: "video/mp4",
  png: "image/png",
  webp: "image/webp",
};

function streamFile(filePath: string, start: number, end: number) {
  const source = createReadStream(filePath, { start, end });
  let stopped = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      source.on("data", (chunk: Buffer) => {
        if (stopped) return;
        source.pause();
        controller.enqueue(new Uint8Array(chunk));
      });
      source.once("end", () => {
        if (stopped) return;
        stopped = true;
        controller.close();
      });
      source.once("error", error => {
        if (stopped) return;
        stopped = true;
        controller.error(error);
      });
    },
    pull() {
      if (!stopped) source.resume();
    },
    cancel() {
      if (stopped) return;
      stopped = true;
      source.destroy();
    },
  });
}

function getByteRange(header: string | null, size: number) {
  if (!header) return { start: 0, end: Math.max(0, size - 1), partial: false };

  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || size === 0 || (!match[1] && !match[2])) return null;

  let start: number;
  let end: number;
  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return null;
    end = Math.min(end, size - 1);
  }

  return { start, end, partial: true };
}

async function serveUpload(request: Request, filename: string) {
  if (!/^[a-zA-Z0-9_-]{1,120}\.(?:gif|jpe?g|png|webp|mp4|mov)$/i.test(filename)) {
    return new Response("Not found", { status: 404 });
  }

  const extension = path.extname(filename).slice(1).toLowerCase();
  const filePath = path.join(process.cwd(), "public", "uploads", filename);
  try {
    const file = await stat(filePath);
    if (!file.isFile()) return new Response("Not found", { status: 404 });

    const range = getByteRange(request.headers.get("range"), file.size);
    if (!range) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${file.size}`, "Accept-Ranges": "bytes" },
      });
    }

    const length = file.size === 0 ? 0 : range.end - range.start + 1;
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Length": String(length),
      "Content-Type": contentTypes[extension],
      "X-Content-Type-Options": "nosniff",
    });
    if (range.partial) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${file.size}`);

    const body = request.method === "HEAD" || file.size === 0
      ? null
      : streamFile(filePath, range.start, range.end);

    return new Response(body, { status: range.partial ? 206 : 200, headers });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return new Response("Not found", { status: 404 });
    }
    throw error;
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  return serveUpload(request, filename);
}

export async function HEAD(
  request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  return serveUpload(request, filename);
}
