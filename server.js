
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, "public");

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store"
  });
  res.end(type.startsWith("application/json") ? JSON.stringify(body) : body);
}

function getInstagramHtml(username) {
  return new Promise((resolve, reject) => {
    const req = https.get({
      hostname: "www.instagram.com",
      path: `/${encodeURIComponent(username)}/`,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9"
      },
      timeout: 12000
    }, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", chunk => {
        data += chunk;
        if (data.length > 3000000) req.destroy();
      });
      response.on("end", () => {
        if (response.statusCode !== 200) {
          reject(new Error(`Instagram returned HTTP ${response.statusCode}`));
          return;
        }
        resolve(data);
      });
    });
    req.on("timeout", () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
  });
}

function extractUid(html) {
  const patterns = [
    /"user"\s*:\s*\{[^}]*?"pk"\s*:\s*"?(\d+)"?/s,
    /"profilePage_[^"]+"\s*:\s*\{"id"\s*:\s*"(\d+)"/,
    /"id"\s*:\s*"(\d+)"\s*,\s*"username"\s*:/,
    /"pk"\s*:\s*"(\d+)"/,
    /"profile_id"\s*:\s*"(\d+)"/
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match && /^\d+$/.test(match[1])) return match[1];
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  console.log(`[${new Date().toISOString()}] ${req.method} ${url.pathname}`);

  if (url.pathname === "/api/health") {
    if (req.method === "HEAD") {
      res.writeHead(200);
      return res.end();
    }
    return send(res, 200, {
      ok: true,
      service: "Instagram UID Converter"
    });
  }

  if (url.pathname === "/api/uid" && req.method === "HEAD") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    return res.end();
  }

  if (url.pathname === "/api/uid" && req.method === "GET") {
    const username = (url.searchParams.get("username") || "")
      .trim()
      .replace(/^@/, "");

    if (!/^[a-zA-Z0-9._]{1,30}$/.test(username)) {
      return send(res, 400, {
        error: "Masukkan username Instagram yang valid."
      });
    }

    try {
      const html = await getInstagramHtml(username);
      const uid = extractUid(html);

      if (!uid) {
        return send(res, 404, {
          error: "UID tidak ditemukan. Instagram mungkin membatasi akses atau mengubah struktur halaman."
        });
      }

      return send(res, 200, { username, uid });
    } catch (error) {
      return send(res, 502, {
        error: "Tidak dapat mengambil profil Instagram saat ini. Coba lagi nanti.",
        detail: process.env.NODE_ENV === "development"
          ? error.message
          : undefined
      });
    }
  }

  const requested = url.pathname === "/"
    ? "index.html"
    : url.pathname.replace(/^\/+/, "");

  const filePath = path.normalize(path.join(ROOT, requested));

  if (!filePath.startsWith(ROOT)) {
    return send(res, 403, { error: "Forbidden" });
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      return send(res, 404, "Not found", "text/plain; charset=utf-8");
    }

    const ext = path.extname(filePath);
    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8"
    };

    send(res, 200, content, types[ext] || "application/octet-stream");
  });
});

server.listen(PORT, () => {
  console.log(`Instagram UID Converter running on port ${PORT}`);
});
