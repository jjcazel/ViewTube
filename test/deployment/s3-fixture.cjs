// A disposable loopback S3 wire-protocol fixture. It exercises the AWS SDK
// upload, signed redirect, read and delete paths without real cloud credentials.
// It deliberately does not claim to validate Neon authentication or quotas.
const http = require("node:http");
const crypto = require("node:crypto");
const objects = new Map();

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const key = url.pathname;
  if (!key.startsWith("/demo-ci/")) {
    res.writeHead(404); return res.end();
  }
  if (req.method === "PUT") {
    const parts = [];
    for await (const chunk of req) parts.push(chunk);
    const bytes = Buffer.concat(parts);
    const md5 = crypto.createHash("md5").update(bytes).digest("base64");
    if (req.headers["content-md5"] && req.headers["content-md5"] !== md5) {
      res.writeHead(400); return res.end("<Error><Code>BadDigest</Code></Error>");
    }
    const etag = '"' + crypto.createHash("md5").update(bytes).digest("hex") + '"';
    objects.set(key, {bytes, type: req.headers["content-type"], etag});
    res.writeHead(200, {ETag: etag}); return res.end();
  }
  if (req.method === "DELETE") {
    objects.delete(key); res.writeHead(204); return res.end();
  }
  const object = objects.get(key);
  if (!object) {
    res.writeHead(404, {"Content-Type":"application/xml"});
    return res.end("<Error><Code>NoSuchKey</Code></Error>");
  }
  res.writeHead(200, {
    "Content-Type": url.searchParams.get("response-content-type") || object.type || "application/octet-stream",
    "Content-Length": object.bytes.length,
    ETag: object.etag,
    "Last-Modified": new Date().toUTCString()
  });
  res.end(req.method === "HEAD" ? undefined : object.bytes);
}).listen(19000, "127.0.0.1", () => console.log("CI object storage listening"));
