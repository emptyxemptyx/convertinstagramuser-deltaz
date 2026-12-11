
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, "public");

function send(res, status, body, type = "application/json; charset=utf-8") {
  if (res.headersSent || res.destroyed) return;

  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store"
  });

  res.end(
    type.startsWith("application/json") ? JSON.stringify(body) : body
  );
}

function getInstagramHtml(username) {
  return new Promise((resolve, reject) => {
    let finished = false;
    let data = "";

    const finish = (error, result) => {
      if (finished) return;
      finished = true;
      clearTimeout(deadline);
      if (error) reject(error);
      else resolve(result);
    };

    const req = https.get({
      hostname: "www.instagram.com",
      path: `/${encodeURIComponent(username)}/`,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "identity"
      }
    }, (response) => {
      if (response.statusCode !== 200) {
  console.log("Instagram redirect/status:", response.statusCode);
  console.log("Instagram Location:", response.headers.location);
  response.resume();
  return finish(
    new Error(`Instagram returned HTTP ${response.statusCode}`)
  );
}

      response.setEncoding("utf8");

      response.on("data", chunk => {
        data += chunk;

        if (data.length > 3000000) {
          response.destroy();
          finish(new Error("Instagram response too large"));
        }
      });

      response.on("end", () => finish(null, data));
      response.on("error", error => finish(error));
    });

    req.on("error", error => finish(error));

    const deadline = setTimeout(() => {
      req.destroy();
      finish(new Error("Instagram request exceeded 8 seconds"));
    }, 8000);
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
    return send(res, 200, {
      ok: true,
      service: "Instagram UID Converter"
    });
  }

  if (url.pathname === "/api/uid" && req.method === "HEAD") {
    res.writeHead(200);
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
      console.log(`Starting Instagram lookup: ${username}`);

      const html = await getInstagramHtml(username);
      const uid = extractUid(html);

      if (!uid) {
        console.log(`UID not found for ${username}`);

        return send(res, 404, {
          error: "UID tidak ditemukan. Instagram mungkin membatasi akses atau mengubah struktur halaman."
        });
      }

      console.log(`UID lookup successful: ${username}`);

      return send(res, 200, { username, uid });

    } catch (error) {
      console.error(`UID lookup failed: ${error.message}`);

      return send(res, 502, {
        error: "Instagram tidak dapat diakses saat ini. Silakan coba lagi nanti."
      });
    }
  }

  const requested = url.pathname === "/"
    ? "index.html"
    : url.pathname.replace(/^\/+/, "");

  const filePath = path.resolve(ROOT, requested);

  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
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
