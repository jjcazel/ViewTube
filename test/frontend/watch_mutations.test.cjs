const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const bundle = fs.readFileSync(path.join(root, "app/assets/javascripts/bundle.js"));
const clip = fs.readFileSync(path.join(root, "test/fixtures/files/viewtube-sample.webm"));
const stylesDir = path.join(root, "app/assets/stylesheets");
function cssFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry => entry.isDirectory() ? cssFiles(path.join(dir, entry.name)) : entry.name.endsWith(".css") ? [path.join(dir, entry.name)] : []);
}
const applicationCSS = path.join(stylesDir, "application.css");
const styles = [...cssFiles(stylesDir).filter(file => file !== applicationCSS), applicationCSS]
  .map(file => fs.readFileSync(file, "utf8").replace(/^@import.*$/gm, "")).join("\n");

const user = { id: 1, first_name: "Test", last_name: "Viewer", email: "test@example.test" };
const video = { id: 1, creatorId: 1, title: "Sample clip", description: "A test clip",
  created_at: "2025-01-01", videoUrl: "/sample.webm?signature=detail",
  likes: 0, dislikes: 0, currentUserDislikes: "nothing", comment_ids: [10], commentsCount: 1 };
const comment = { id: 10, video_id: 1, user_id: 1, body: "Existing comment", first_name: "Test", last_name: "Viewer" };

// Exercise the production React bundle with the shape of jquery-rails' real
// Deferred: its public value is thenable, but has no native catch/finally.
// This intentionally differs from the native Promise in the general smoke
// fixture, which could not detect a jqXHR .finally() exception.
const html = `<!doctype html><html><head><meta charset="utf-8"><title>ViewTube watch mutation fixture</title>
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/application.css">
<script>
window.currentUser = ${JSON.stringify(user)};
for (const image of ["logoUrl","uploadUrl","playIconUrl","thumbsDownUrl","thumbsDownBlueUrl","thumbsUpUrl","thumbsUpBlueUrl","hamburgerUrl","magGlass","magGlassDarker"]) window[image] = "/placeholder.svg";
function deferred(promise) {
  // jQuery resolves with data, textStatus, jqXHR; rejects with jqXHR.
  promise.catch(() => {});
  return { then(done, fail) {
    return deferred(promise.then(data => done ? done(data, "success", {}) : data,
      error => fail ? fail(error, "error", "") : Promise.reject(error)));
  }};
}
window.ajaxSettled = [];
window.$ = { ajax: ({ method, type, url, data }) => {
  const verb = method || type || "GET";
  const target = new URL(url, window.location.href);
  const params = new URLSearchParams();
  function append(values, prefix = "") {
    for (const [key, value] of Object.entries(values || {})) {
      const field = prefix ? prefix + "[" + key + "]" : key;
      if (value && typeof value === "object") append(value, field);
      else if (value !== undefined) params.append(field, value);
    }
  }
  const options = { method: verb };
  if (data) {
    append(data);
    if (verb === "GET") target.search = params.toString();
    else options.body = params;
  }
  return deferred(fetch(target, options).then(async response => {
    const json = await response.json();
    window.ajaxSettled.push(verb + " " + target.pathname);
    if (!response.ok) throw { responseJSON: json, status: response.status };
    return json;
  }));
}};
</script><script src="/assets/bundle.js"></script></head><body><div id="root"></div></body></html>`;

const detail = (item, comments = {}, views = {}) => ({ video: { [item.id]: item }, comments, views });
function gate() {
  let release;
  let start;
  return { started: new Promise(resolve => { start = resolve; }),
    until: new Promise(resolve => { release = resolve; }),
    start: () => start(), release: () => release() };
}

test("watch mutations preserve playback, scroll, route, and newer state with jqXHR-like responses", { timeout: 90_000 }, async (t) => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  let documentRequests = 0;
  let detailRequests = 0;
  let reactionAttempts = 0;
  let commentAttempts = 0;
  let deleteAttempts = 0;
  const viewGate = gate();
  const reactionGate = gate();
  const revisitReactionGate = gate();
  const revisitCommentGate = gate();
  const revisitDetailGate = gate();
  t.after(() => [viewGate, reactionGate, revisitReactionGate, revisitCommentGate, revisitDetailGate].forEach(g => g.release()));

  let current = video;
  let currentComments = { "10": comment };
  await page.route("http://viewtube.test/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const verb = request.method();
    const endpoint = url.pathname;
    if (/^(\/|\/(?:signin|login|signup|search|upload)|\/videos\/\d+)$/.test(endpoint)) {
      documentRequests++;
      return route.fulfill({ contentType: "text/html", body: html });
    }
    if (endpoint === "/assets/application.css") return route.fulfill({ contentType: "text/css", body: styles });
    if (endpoint === "/assets/bundle.js") return route.fulfill({ contentType: "application/javascript", body: bundle });
    if (endpoint === "/placeholder.svg") return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"/>' });
    if (endpoint === "/sample.webm") return route.fulfill({ contentType: "video/webm", body: clip });
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (endpoint === "/api/users") return json({ "1": user });
    if (endpoint === "/api/videos" && verb === "GET") {
      return json({ "1": { id: 1, title: video.title, description: video.description,
        creatorId: 1, created_at: video.created_at, videoUrl: "/sample.webm?signature=list", views: 0 } });
    }
    if (endpoint === "/api/videos/1" && verb === "GET") {
      detailRequests++;
      const snapshot = detail(current, { ...currentComments });
      if (detailRequests === 2) {
        revisitDetailGate.start();
        await revisitDetailGate.until;
      }
      return json(snapshot);
    }
    if (endpoint === "/api/videos/1/views" && verb === "POST") {
      viewGate.start();
      await viewGate.until;
      // Deliberately stale reaction/comment data and a refreshed media URL.
      return json(detail({ ...video, videoUrl: "/sample.webm?signature=view" }, { "10": comment },
        { "1": { id: 1, video_id: 1 } }));
    }
    if (endpoint === "/api/videos/1/likes" && verb === "POST") {
      reactionAttempts++;
      if (reactionAttempts === 1) return json(["Could not save"], 422);
      const isDislike = new URLSearchParams(request.postData()).get("like[is_dislike]") === "true";
      if (reactionAttempts === 2) {
        reactionGate.start();
        await reactionGate.until;
      }
      if (reactionAttempts === 4) {
        revisitReactionGate.start();
        await revisitReactionGate.until;
      }
      const value = String(isDislike);
      const togglingOff = current.currentUserDislikes === value;
      current = { ...current, likes: !togglingOff && !isDislike ? 1 : 0,
        dislikes: !togglingOff && isDislike ? 1 : 0,
        currentUserDislikes: togglingOff ? "nothing" : value, videoUrl: "/sample.webm?signature=reaction" + reactionAttempts };
      // The related snapshot is intentionally stale and must not resurrect
      // deleted comments or reset a newer view count/player URL.
      return json(detail(current, { "10": comment }));
    }
    if (endpoint === "/api/videos/1/comments" && verb === "POST") {
      commentAttempts++;
      if (commentAttempts === 1) return json(["Could not post"], 422);
      if (commentAttempts === 3) {
        revisitCommentGate.start();
        await revisitCommentGate.until;
      }
      const added = { ...comment, id: 9 + commentAttempts, body: new URLSearchParams(request.postData()).get("body") };
      currentComments[added.id] = added;
      return json(added, 201);
    }
    if (endpoint === "/api/comments/10" && verb === "DELETE") {
      deleteAttempts++;
      if (deleteAttempts === 1) return json(["Could not delete"], 422);
      delete currentComments[10];
      return json(comment);
    }
    return json({ error: "unexpected " + verb + " " + endpoint }, 404);
  });
  page.on("pageerror", error => { errors.push(error.message); console.error(error.stack); });

  await page.goto("http://viewtube.test/videos/1");
  await viewGate.started;
  // A view-count write is pending; playback should not be blocked by it.
  const player = page.locator("video.video-big");
  await player.waitFor();
  await player.evaluate(async element => {
    element.muted = true;
    await element.play();
    while (element.currentTime < .25) {
      await new Promise(resolve => element.addEventListener("timeupdate", resolve, { once: true }));
    }
    element.pause();
    window.startTime = element.currentTime;
    window.originalPlayer = element;
    window.playerEmptied = 0;
    element.addEventListener("emptied", () => window.playerEmptied++);
  });

  const like = page.getByRole("button", { name: "Like", exact: true });
  const dislike = page.getByRole("button", { name: "Dislike", exact: true });
  await like.click();
  await page.getByText("Could not save your reaction. Please try again.").waitFor();
  await like.click();
  await reactionGate.started;
  assert(await like.isDisabled() && await dislike.isDisabled());

  const input = page.getByRole("textbox", { name: "Add a public comment" });
  const post = page.getByRole("button", { name: "COMMENT", exact: true });
  await input.fill("New comment");
  await post.click();
  await page.getByText("Could not post your comment. Please try again.").waitFor();
  assert.equal(await input.inputValue(), "New comment");
  assert.equal(await input.getAttribute("readonly"), null);
  await post.click();
  await page.getByText("New comment", { exact: true }).waitFor();
  assert.equal(await input.inputValue(), "");
  await page.getByText("2 Comments", { exact: true }).waitFor();

  const remove = page.locator("li.comment-item").filter({ hasText: "Existing comment" })
    .getByRole("button", { name: "Delete comment" });
  await remove.click();
  await page.getByText("Could not delete this comment.").waitFor();
  await remove.click();
  await page.getByText("Existing comment", { exact: true }).waitFor({ state: "detached" });
  await page.getByText("1 Comments", { exact: true }).waitFor();

  const before = await page.evaluate(() => ({ scroll: scrollY, path: location.pathname + location.search + location.hash }));
  reactionGate.release();
  await page.locator(".like-text").first().getByText("1", { exact: true }).waitFor();
  assert.equal(await like.getAttribute("aria-pressed"), "true");
  // Now a delayed view snapshot arrives. It must update only the count.
  viewGate.release();
  await page.getByText("1 views", { exact: true }).waitFor();
  assert.equal(await like.getAttribute("aria-pressed"), "true");
  assert.equal(await page.getByText("Existing comment", { exact: true }).count(), 0);
  assert.equal(await page.getByText("New comment", { exact: true }).count(), 1);
  const after = await page.evaluate(() => ({ scroll: scrollY, path: location.pathname + location.search + location.hash }));
  assert.equal(after.path, before.path);
  // Browser scroll anchoring can adjust for the removed error text, but never
  // jump to the top or perform a new navigation.
  assert(Math.abs(after.scroll - before.scroll) <= 1, "Mutation response changed scroll position");

  await dislike.click();
  await page.locator(".like-text").last().getByText("1", { exact: true }).waitFor();
  assert.equal(await dislike.getAttribute("aria-pressed"), "true");
  const playback = await player.evaluate(element => ({ sameNode: element === window.originalPlayer,
    time: element.currentTime, startTime: window.startTime, paused: element.paused, emptied: window.playerEmptied,
    source: element.querySelector("source").getAttribute("src") }));
  assert(playback.sameNode, "Video element was remounted");
  assert.equal(playback.source, "/sample.webm?signature=detail");
  assert(playback.startTime >= .25 && playback.startTime < 1.9, "Fixture did not play: " + JSON.stringify(playback));
  assert(Math.abs(playback.time - playback.startTime) < 0.1, "Playback position changed: " + JSON.stringify(playback));
  assert.equal(playback.paused, true);
  assert.equal(playback.emptied, 0);
  assert.equal(documentRequests, 1);
  assert.equal(detailRequests, 1);
  assert.equal(reactionAttempts, 3);
  assert.equal(commentAttempts, 2);
  assert.equal(deleteAttempts, 2);

  // A user can leave/revisit a watch route before prior writes settle. If the
  // revisit GET snapshots old data and returns last, mutation revisions keep
  // newer state (the reaction lock also survives the original page unmount).
  await dislike.click();
  await revisitReactionGate.started;
  await input.fill("Comment during revisit");
  await post.click();
  await revisitCommentGate.started;
  await page.getByRole("link", { name: "ViewTube" }).click();
  await page.waitForURL("**/");
  await page.locator('a[href="/videos/1"]').first().click();
  await page.waitForURL("**/videos/1");
  await revisitDetailGate.started;
  revisitReactionGate.release();
  revisitCommentGate.release();
  await page.waitForFunction(() => {
    const count = endpoint => window.ajaxSettled.filter(item => item === endpoint).length;
    return count("POST /api/videos/1/likes") === 4 && count("POST /api/videos/1/comments") === 3;
  });
  revisitDetailGate.release();
  await page.getByText("Comment during revisit", { exact: true }).waitFor();
  await page.getByText("2 Comments", { exact: true }).waitFor();
  assert.equal(await dislike.getAttribute("aria-pressed"), "false");
  assert.equal(await like.getAttribute("aria-pressed"), "false");
  assert.equal(await page.getByText("Existing comment", { exact: true }).count(), 0);
  assert.equal(documentRequests, 1);
  assert.equal(detailRequests, 2);
  assert.deepEqual(errors, []);
});
