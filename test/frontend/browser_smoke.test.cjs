const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const bundle = fs.readFileSync(path.join(root, "app/assets/javascripts/bundle.js"));
const clip = fs.readFileSync(path.join(root, "test/fixtures/files/viewtube-sample.webm"));

// This browser test exercises the exact built React entry point, navigation,
// forms, Redux updates and HTTP request shapes. Rails endpoints are stubbed
// intentionally; Rails integration tests independently verify API/storage.
const html = `<!doctype html><html><head><title>ViewTube fixture</title>
<script>
for (const image of ["logoUrl", "uploadUrl", "playIconUrl", "thumbsDownUrl", "thumbsDownBlueUrl", "thumbsUpUrl", "thumbsUpBlueUrl", "hamburgerUrl", "magGlass", "magGlassDarker"]) {
  window[image] = "/placeholder.svg";
}
window.$ = { ajax: async ({ method, type, url, data }) => {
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
  if (data instanceof FormData) options.body = data;
  else if (data) {
    append(data);
    if (verb === "GET") target.search = params.toString();
    else options.body = params;
  }
  const response = await fetch(target, options);
  const json = await response.json();
  if (!response.ok) throw { responseJSON: json };
  return json;
}};
</script>
<script src="/assets/bundle.js"></script></head><body><div id="root"></div></body></html>`;

const user = { id: 1, first_name: "Test", last_name: "Viewer", email: "test@example.test" };
const video = {
  id: 1, creatorId: 1, title: "Sample clip", description: "A test clip",
  created_at: "2025-01-01T00:00:00Z", videoUrl: "/sample.webm", views: 0,
  likes: 0, dislikes: 0, currentUserDislikes: "nothing", comment_ids: []
};
const detail = { video: { "1": video }, comments: {}, views: {} };

test("production entry point, hash navigation, search, sign-in, and signed-in actions", { timeout: 60_000 }, async (t) => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  const apiRequests = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => { errors.push(error.message); console.error(error.stack); });

  let current = video;
  let commented = false;
  let liked = false;
  let uploaded = null;
  let signedUp = false;
  await page.route("http://viewtube.test/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const verb = request.method();
    const endpoint = url.pathname;
    if (endpoint === "/") return route.fulfill({ contentType: "text/html", body: html });
    if (endpoint === "/assets/bundle.js") return route.fulfill({ contentType: "application/javascript", body: bundle });
    if (endpoint === "/placeholder.svg") return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="black"/></svg>' });
    if (endpoint === "/sample.webm") return route.fulfill({ contentType: "video/webm", body: clip });

    apiRequests.push({ verb, endpoint, search: url.searchParams.get("search"), body: request.postData() || "" });
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (endpoint === "/api/videos" && verb === "GET") return json({ "1": current });
    if (endpoint === "/api/videos" && verb === "POST") {
      const body = request.postData();
      assert(body.includes("Browser upload") && body.includes("viewtube-sample.webm"));
      uploaded = { ...video, id: 2, title: "Browser upload", description: "Upload smoke" };
      return json({ ...detail, video: { "2": uploaded } });
    }
    if (endpoint === "/api/users" && verb === "GET") return json({ "1": user });
    if (endpoint === "/api/users" && verb === "POST") {
      signedUp = new URLSearchParams(request.postData()).get("user[email]") === user.email;
      return json(user);
    }
    if (endpoint === "/api/videos/1" && verb === "GET") return json({ ...detail, video: { "1": current } });
    if (endpoint === "/api/videos/1/views" && verb === "POST") return json(detail);
    if ((endpoint === "/api/videos/2" && verb === "GET") || (endpoint === "/api/videos/2/views" && verb === "POST")) {
      return json({ ...detail, video: { "2": uploaded } });
    }
    if (endpoint === "/api/identifier" && verb === "GET") {
      return json({ identifier: url.searchParams.get("identifier[identifier]") === user.email });
    }
    if (endpoint === "/api/session" && verb === "POST") {
      const password = new URLSearchParams(request.postData()).get("user[password]");
      return password === "test-password" ? json(user) : json(["Incorrect password"], 404);
    }
    if (endpoint === "/api/session" && verb === "DELETE") return json({});
    if (endpoint === "/api/videos/1/likes" && verb === "POST") {
      liked = true;
      current = { ...current, likes: 1, currentUserDislikes: "false" };
      return json({ ...detail, video: { "1": current } });
    }
    if (endpoint === "/api/videos/1/comments" && verb === "POST") {
      commented = true;
      return json({ id: 10, body: new URLSearchParams(request.postData()).get("body"),
        user_id: 1, video_id: 1, first_name: "Test", last_name: "Viewer" });
    }
    return json({ error: "unexpected fixture request" }, 404);
  });

  await page.goto("http://viewtube.test/#/");
  await page.getByText("Sample clip", { exact: true }).waitFor();
  assert.equal(await page.getByText("Trending", { exact: true }).count(), 1);

  await page.getByPlaceholder("Search").fill("Sample");
  await page.locator("form.search-container .button-search").click();
  await page.waitForURL("**/#/search");
  await page.getByText('Search Results for "Sample"').waitFor();
  await page.getByText("Sample clip", { exact: true }).waitFor();
  assert(apiRequests.some((r) => r.endpoint === "/api/videos" && r.search === "Sample"));
  await page.getByText("Sample clip", { exact: true }).click();
  await page.waitForURL("**/#/videos/1");
  await page.getByText("A test clip").waitFor();
  assert.equal(await page.locator("video.video-big source").getAttribute("src"), "/sample.webm");

  // Guests can view videos without starting an authenticated API action.
  await page.locator("img.thumbs-gray").first().click();
  await page.waitForURL("**/#/signin");
  assert(!apiRequests.some((r) => r.verb === "POST" && /\/(likes|views)$/.test(r.endpoint)));
  await page.getByPlaceholder("Email").fill("unknown@example.test");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("Couldn't find your Viewtube Account").waitFor();
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/#/login");
  await page.getByText(user.email, { exact: true }).waitFor();

  await page.getByPlaceholder("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("Incorrect password").waitFor();
  assert(page.url().endsWith("#/login"));
  await page.getByPlaceholder("Password").fill("test-password");
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/#/");
  await page.getByText("Recommended", { exact: true }).waitFor();
  assert(!JSON.stringify(await page.evaluate(() => history.state)).includes("test-password"));

  await page.getByText("Sample clip", { exact: true }).click();
  await page.waitForURL("**/#/videos/1");
  await page.getByText("A test clip").waitFor();
  await page.locator("img.thumbs-gray").first().click();
  await page.locator(".like-text").first().getByText("1", { exact: true }).waitFor();
  assert(liked);
  await page.getByPlaceholder("Add a public comment...").fill("Browser smoke comment");
  await page.getByRole("button", { name: "COMMENT", exact: true }).click();
  await page.getByText("Browser smoke comment", { exact: true }).waitFor();
  assert(commented);

  await page.locator('a[href="#/upload"]').first().click();
  await page.waitForURL("**/#/upload");
  await page.locator("#file-upload").setInputFiles(path.join(root, "test/fixtures/files/viewtube-sample.webm"));
  await page.getByPlaceholder("Title (required)").fill("Browser upload");
  await page.getByPlaceholder("Description (required)").fill("Upload smoke");
  await page.getByRole("button", { name: "SUBMIT", exact: true }).click();
  await page.waitForURL("**/#/videos/2");
  await page.getByText("Upload smoke", { exact: true }).waitFor();
  assert(uploaded);

  await page.locator(".signin-cont").click();
  await page.getByText("Sign out", { exact: true }).click();
  await page.waitForURL("**/#/");
  await page.getByText("Trending", { exact: true }).waitFor();
  assert(apiRequests.some((r) => r.verb === "DELETE" && r.endpoint === "/api/session"));

  // Navigate directly to the signup screen, ensuring it remains reachable.
  await page.goto("http://viewtube.test/#/signup");
  await page.getByText("Create your ViewTube Account", { exact: true }).waitFor();
  await page.getByPlaceholder("First name").fill("Test");
  await page.getByPlaceholder("Last name").fill("Viewer");
  await page.getByPlaceholder("Your email address").fill(user.email);
  await page.getByPlaceholder("Password").fill("test-password");
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/#/");
  await page.getByText("Recommended", { exact: true }).waitFor();
  assert(signedUp);
  assert.deepEqual(errors, []);
});
