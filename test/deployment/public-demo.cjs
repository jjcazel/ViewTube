const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const origin = `http://127.0.0.1:${process.env.PORT || 10000}`;
const sample = fs.readFileSync(path.join(__dirname, "../fixtures/files/viewtube-sample.webm"));

// Exercise real HTTP routes against a disposable production app. The local
// runner simulates a TLS-terminating proxy; follow signed paths via its HTTP
// listener rather than sending TLS directly to Puma.
function throughLocalProxy(value) {
  const url = new URL(value, origin);
  return new URL(url.pathname + url.search, origin);
}

function request(value, options = {}) {
  return fetch(throughLocalProxy(value), {
    redirect: "manual",
    ...options,
  });
}

async function run() {
  const page = await request("/");
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /window\.viewtubeReadOnlyDemo\s*=\s*true/);
  const asset = html.match(/(?:src|href)="([^"]*\/assets\/application[^"]*\.js)"/);
  assert.ok(asset, "Expected precompiled application JavaScript");
  assert.equal((await request(asset[1])).status, 200);

  const catalog = await request("/api/videos?search=sample");
  assert.equal(catalog.status, 200);
  const videos = Object.values(await catalog.json());
  assert.equal(videos.length, 1);
  const video = videos[0];
  assert.equal(video.title, "ViewTube sample clip");
  assert.ok(video.videoUrl);
  assert.equal((await request(`/api/videos/${video.id}`)).status, 200);

  // BrowserRouter deep links must serve the production app shell on refresh.
  for (const route of ["/search?q=sample", `/videos/${video.id}`, "/signin", "/login", "/signup", "/upload"]) {
    const shell = await request(route);
    assert.equal(shell.status, 200, `${route} should serve the app shell`);
    assert.match(await shell.text(), /window\.viewtubeReadOnlyDemo\s*=\s*true/);
  }
  assert.equal((await request("/unknown-viewtube-route")).status, 404);

  let playback = await request(video.videoUrl);
  if (playback.status >= 300 && playback.status < 400) {
    assert.ok(playback.headers.get("location"), "Expected signed media redirect");
    playback = await request(playback.headers.get("location"));
  }
  assert.equal(playback.status, 200);
  assert.match(playback.headers.get("content-type"), /^video\/webm/);
  assert.deepEqual(Buffer.from(await playback.arrayBuffer()), sample);

  for (const [method, endpoint] of [
    ["POST", "/api/users"], ["POST", "/api/session"], ["POST", "/api/videos"],
    ["POST", `/api/videos/${video.id}/comments`],
    ["POST", `/api/videos/${video.id}/likes`],
    ["POST", `/api/videos/${video.id}/views`],
    ["DELETE", `/api/videos/${video.id}`],
    ["POST", "/rails/active_storage/direct_uploads"],
  ]) {
    const response = await request(endpoint, {method});
    assert.equal(response.status, 403, `${method} ${endpoint} must be blocked`);
  }
  const after = await request("/api/videos");
  assert.equal(Object.values(await after.json()).length, 1);
  console.log("Production demo HTML, asset, search, detail, exact video bytes and write guards passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
