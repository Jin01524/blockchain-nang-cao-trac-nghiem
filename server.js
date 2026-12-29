import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "public");

const PORT = Number.parseInt(process.env.PORT || "8080", 10);
const HOST = process.env.HOST || "0.0.0.0";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
};

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const method = req.method || "GET";
      if (method !== "GET" && method !== "HEAD") {
        res.writeHead(405, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
        res.end("Method Not Allowed");
        return;
      }

      const rawUrl = req.url || "/";
      const urlPath = decodeURIComponent(rawUrl.split("?")[0]);

      if (urlPath === "/healthz") {
        const body = JSON.stringify({ status: "ok", timestamp: new Date().toISOString() });
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        if (method === "HEAD") {
          res.end();
        } else {
          res.end(body);
        }
        return;
      }

      const relativePath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

      if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== PUBLIC_DIR) {
        res.writeHead(403, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }

      let filePath = resolvedPath;
      let stat = await fs.stat(filePath).catch(() => null);

      if (stat?.isDirectory()) {
        filePath = path.join(filePath, "index.html");
        stat = await fs.stat(filePath).catch(() => null);
      }

      if (!stat || !stat.isFile()) {
        // Fallback to index.html for unknown app routes
        if (!path.extname(urlPath)) {
          filePath = path.join(PUBLIC_DIR, "index.html");
          stat = await fs.stat(filePath).catch(() => null);
        }
      }

      if (!stat || !stat.isFile()) {
        res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";
      const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
      const cacheControl = ext === ".html" ? "no-cache" : "public, max-age=0, must-revalidate";

      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, {
          ...SECURITY_HEADERS,
          ETag: etag,
          "Cache-Control": cacheControl,
        });
        res.end();
        return;
      }

      const content = await fs.readFile(filePath);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": contentType,
        "Content-Length": String(content.byteLength),
        ETag: etag,
        "Cache-Control": cacheControl,
      });

      if (method === "HEAD") {
        res.end();
      } else {
        res.end(content);
      }
    } catch (err) {
      console.error("Request error:", err);
      if (!res.headersSent) {
        res.writeHead(500, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
      }
      res.end("Internal Server Error");
    }
  });
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
