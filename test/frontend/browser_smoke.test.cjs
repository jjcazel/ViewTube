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


// This browser test exercises the exact built React entry point, navigation,
// forms, Redux updates and HTTP request shapes. Rails endpoints are stubbed
// intentionally; Rails integration tests independently verify API/storage.
const html = `<!doctype html><html><head><meta charset="utf-8"><title>ViewTube fixture</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/application.css">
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
const otherVideo = { ...video, id: 3, title: "Other clip", description: "Another test clip" };

test("production entry point, path navigation, search, sign-in, and signed-in actions", { timeout: 90_000 }, async (t) => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const apiRequests = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => { errors.push(error.message); console.error(error.stack); });

  let current = video;
  let commented = false;
  let liked = false;
  let uploaded = null;
  let uploadAttempts = 0;
  let commentAttempts = 0;
  let signedUp = false;
  let releaseOther;
  let markOtherStarted;
  const otherStarted = new Promise(resolve => { markOtherStarted = resolve; });
  const otherGate = new Promise(resolve => { releaseOther = resolve; });
  t.after(() => releaseOther());
  await page.route("http://viewtube.test/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const verb = request.method();
    const endpoint = url.pathname;
    if (/^(\/|\/(?:signin|login|signup|search|upload)|\/videos\/\d+)$/.test(endpoint)) return route.fulfill({ contentType: "text/html", body: url.searchParams.has("demo") ? html.replace("<script>", "<script>window.viewtubeReadOnlyDemo = true;") : url.searchParams.has("restricted") ? html.replace("<script>", "<script>window.viewtubeRestrictedDemo = true;") : html });
    if (endpoint === "/assets/application.css") return route.fulfill({ contentType: "text/css", body: styles });
    if (endpoint === "/assets/bundle.js") return route.fulfill({ contentType: "application/javascript", body: bundle });
    if (endpoint === "/placeholder.svg") return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="black"/></svg>' });
    if (endpoint === "/sample.webm") return route.fulfill({ contentType: "video/webm", body: clip });

    apiRequests.push({ verb, endpoint, search: url.searchParams.get("search"), body: request.postData() || "" });
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (endpoint === "/api/videos" && verb === "GET") {
      const search = url.searchParams.get("search");
      if (search === "Other") {
        markOtherStarted();
        await otherGate;
      }
      const list = [current, otherVideo].filter(item => !search || item.title.includes(search));
      return json(Object.fromEntries(list.map(item => [item.id, item])));
    }
    if (endpoint === "/api/videos" && verb === "POST") {
      const body = request.postData();
      assert(body.includes("Browser upload") && body.includes("viewtube-sample.webm"));
      uploadAttempts++;
      if (uploadAttempts === 1) return json(["That file is too large."], 422);
      uploaded = { ...video, id: 2, title: "Browser upload", description: "Upload smoke" };
      return json({ ...detail, video: { "2": uploaded } });
    }
    if (endpoint === "/api/users" && verb === "GET") return json({ "1": { id: user.id, first_name: user.first_name, last_name: user.last_name } });
    if (endpoint === "/api/users" && verb === "POST") {
      signedUp = new URLSearchParams(request.postData()).get("user[email]") === user.email;
      return json(user);
    }
    if (endpoint === "/api/videos/1" && verb === "GET") return json({ ...detail, video: { "1": current } });
    if (endpoint === "/api/videos/1/views" && verb === "POST") return json({ ...detail, video: { "1": current } });
    if ((endpoint === "/api/videos/2" && verb === "GET") || (endpoint === "/api/videos/2/views" && verb === "POST")) {
      return json({ ...detail, video: { "2": uploaded } });
    }
    if (endpoint === "/api/identifier" && verb === "GET") {
      return json({ identifier: Boolean(url.searchParams.get("identifier[identifier]")?.includes("@")) });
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
      commentAttempts++;
      if (commentAttempts === 1) return json(["Could not post comment"], 422);
      commented = true;
      return json({ id: 10, body: new URLSearchParams(request.postData()).get("body"),
        user_id: 1, video_id: 1, first_name: "Test", last_name: "Viewer" });
    }
    return json({ error: "unexpected fixture request" }, 404);
  });

  // Old hash links (including a stray empty query) are replaced in place.
  await page.goto("http://viewtube.test/?#/");
  await page.waitForURL("http://viewtube.test/");
  await page.getByText("Sample clip", { exact: true }).waitFor();
  assert.equal(await page.getByText("Trending", { exact: true }).count(), 1);
  // A sparse library features the real newest video; no duplicate or filler.
  await page.getByText("Latest upload", { exact: true }).waitFor();
  assert.equal(await page.locator(".featured-card").getByText("Other clip", { exact: true }).count(), 1);
  assert.equal(await page.locator(".index-item").count(), 2);
  const themeColor = selector => page.locator(selector).evaluate(node => getComputedStyle(node).backgroundColor);
  const assertAccountCentered = async (selector, background, tall = false) => {
    const geometry = await page.locator(selector).evaluate(node => {
      const box = node.getBoundingClientRect();
      const account = document.querySelector(".account-page");
      const pageBox = account.getBoundingClientRect();
      return { width: innerWidth, height: innerHeight, top: box.top,
        bottom: box.bottom, centerX: (box.left + box.right) / 2,
        pageTop: pageBox.top, pageHeight: pageBox.height,
        backgrounds: [document.documentElement, document.body, document.getElementById("root"), account]
          .map(el => getComputedStyle(el).backgroundColor),
        scrollWidth: document.documentElement.scrollWidth };
    });
    assert.equal(geometry.pageTop, 0, "Unexpected strip before the account page");
    assert(geometry.pageHeight >= geometry.height - 1);
    assert(geometry.backgrounds.every(color => color === background), "Mixed account backgrounds: " + JSON.stringify(geometry));
    assert(geometry.scrollWidth <= geometry.width, "Account page overflows horizontally");
    assert(Math.abs(geometry.centerX - geometry.width / 2) <= 2, "Form is not horizontally centered");
    assert(geometry.top >= 0, "Top of account form is clipped");
    if (tall) {
      assert(geometry.pageHeight > geometry.height, "Expected tall form to scroll");
      const next = page.getByRole("button", { name: "Next" });
      await next.scrollIntoViewIfNeeded();
      assert(await next.isVisible(), "Form submit must remain reachable");
      await page.evaluate(() => window.scrollTo(0, 0));
    } else {
      assert(Math.abs((geometry.top + geometry.bottom) / 2 - geometry.height / 2) <= 3,
        "Form is not vertically centered: " + JSON.stringify(geometry));
    }
  };
  assert.equal(await themeColor(".navbar-container"), "rgb(15, 15, 15)");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  assert.equal(await themeColor(".navbar-container"), "rgb(255, 255, 255)");
  assert.equal(await themeColor(".row-wrapper"), "rgb(255, 255, 255)");
  await page.reload();
  await page.getByRole("button", { name: "Switch to dark theme" }).waitFor();
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  assert.equal(await themeColor(".navbar-container"), "rgb(15, 15, 15)");
  const navigation = page.getByRole("button", { name: "Navigation" });
  await navigation.click();
  assert.equal(await navigation.getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator("#navigation-sidebar").evaluate(node => Math.round(node.getBoundingClientRect().width)), 220);
  await navigation.click();
  assert.equal(await navigation.getAttribute("aria-expanded"), "false");

  await page.getByPlaceholder("Search").fill("Sample");
  await page.locator("form.search-container .button-search").click();
  await page.waitForURL("**/search?q=Sample");
  await page.getByText('Search Results for "Sample"').waitFor();
  await page.getByText("Sample clip", { exact: true }).waitFor();
  assert(apiRequests.some((r) => r.endpoint === "/api/videos" && r.search === "Sample"));
  assert.equal(await page.getByText("Other clip", { exact: true }).count(), 0);
  await page.goBack();
  await page.waitForURL("http://viewtube.test/");
  await page.getByText("Trending", { exact: true }).waitFor();
  await page.goForward();
  await page.waitForURL("**/search?q=Sample");
  await page.getByText('Search Results for "Sample"').waitFor();
  // Direct reloads and legacy bookmarked search queries remain usable.
  await page.reload();
  await page.getByText('Search Results for "Sample"').waitFor();
  await page.getByText("Sample clip", { exact: true }).waitFor();
  await page.goto("http://viewtube.test/?keep=1#/search?q=Sample");
  await page.waitForURL("**/search?q=Sample&keep=1");
  await page.getByText("Sample clip", { exact: true }).waitFor();

  // Search results must be independent of other fetched entities and of a slower earlier request.
  await page.getByPlaceholder("Search").fill("Other");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.waitForURL("**/search?q=Other");
  await page.getByText('Search Results for "Other"').waitFor();
  await otherStarted;
  await page.getByPlaceholder("Search").fill("Sample");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.waitForURL("**/search?q=Sample");
  await page.getByText("Sample clip", { exact: true }).waitFor();
  const olderResponse = page.waitForResponse(response => new URL(response.url()).searchParams.get("search") === "Other");
  releaseOther();
  await olderResponse;
  await page.waitForTimeout(100);
  assert.equal(await page.getByText("Other clip", { exact: true }).count(), 0);
  await page.getByPlaceholder("Search").fill("absent");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByText('No videos match "absent".').waitFor();
  await page.getByRole("link", { name: "ViewTube" }).click();
  await page.getByText("Other clip", { exact: true }).waitFor();

  await page.goto("http://viewtube.test/videos/999");
  await page.getByText("This video could not be loaded.").waitFor();
  await page.getByRole("link", { name: "Back to ViewTube" }).click();
  await page.getByText("Sample clip", { exact: true }).click();
  await page.waitForURL("**/videos/1");
  await page.getByText("A test clip").waitFor();
  assert.equal(await page.locator("video.video-big source").getAttribute("src"), "/sample.webm");
  await page.reload();
  await page.getByText("A test clip").waitFor();
  assert.equal(new URL(page.url()).pathname, "/videos/1");

  // Guests can view videos without starting an authenticated API action.
  await page.locator("img.thumbs-gray").first().click();
  await page.waitForURL("**/signin");
  assert(!apiRequests.some((r) => r.verb === "POST" && /\/(likes|views)$/.test(r.endpoint)));
  // Direct legacy password URL without email returns to the clean first step.
  await page.goto("http://viewtube.test/?#/login");
  await page.waitForURL("http://viewtube.test/signin");
  await page.locator(".email-form").waitFor();
  assert.equal(await themeColor(".email-form"), "rgb(33, 33, 33)");
  await assertAccountCentered(".email-form", "rgb(15, 15, 15)");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  assert.equal(await themeColor(".email-form"), "rgb(244, 244, 244)");
  await assertAccountCentered(".email-form", "rgb(255, 255, 255)");
  await page.setViewportSize({ width: 390, height: 844 });
  await assertAccountCentered(".email-form", "rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await assertAccountCentered(".email-form", "rgb(15, 15, 15)");
  await page.getByPlaceholder("Email").fill("");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("Enter a valid email address.").waitFor();
  // Correct a mistyped email after reaching the password step. The Change
  // email control is keyboard accessible and restores the original draft,
  // while password and session errors never carry into the next attempt.
  const wrongEmail = "wrong@example.test";
  await page.getByPlaceholder("Email").fill(wrongEmail);
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/login");
  await page.getByText(wrongEmail, { exact: true }).waitFor();
  await assertAccountCentered(".email-form", "rgb(15, 15, 15)");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await assertAccountCentered(".email-form", "rgb(255, 255, 255)");
  await page.setViewportSize({ width: 1280, height: 900 });
  await assertAccountCentered(".email-form", "rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await assertAccountCentered(".email-form", "rgb(15, 15, 15)");
  assert(!page.url().includes(wrongEmail));

  await page.getByPlaceholder("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("Incorrect password").waitFor();
  assert(page.url().endsWith("/login"));
  await page.getByRole("link", { name: "Change email", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/signin");
  const emailField = page.getByPlaceholder("Email");
  await emailField.waitFor();
  assert.equal(await emailField.inputValue(), wrongEmail);
  assert.equal(await emailField.evaluate(node => document.activeElement === node), true);
  assert.equal(await page.getByText("Incorrect password").count(), 0);
  assert(!JSON.stringify(await page.evaluate(() => history.state)).includes("wrong-password"));
  await emailField.fill(user.email);
  await emailField.press("Enter");
  await page.waitForURL("http://viewtube.test/login");
  assert(!page.url().includes(user.email));
  await page.getByText(user.email, { exact: true }).waitFor();
  assert.equal(await page.getByPlaceholder("Password").inputValue(), "");
  assert.equal(await page.getByText("Incorrect password").count(), 0);
  await page.getByPlaceholder("Password").fill("test-password");
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/");
  await page.getByText("Recommended", { exact: true }).waitFor();
  await page.locator(".user-email").getByText(user.email, { exact: true }).waitFor();
  assert(!JSON.stringify(await page.evaluate(() => history.state)).includes("test-password"));

  await page.getByText("Sample clip", { exact: true }).click();
  await page.waitForURL("**/videos/1");
  await page.getByText("A test clip").waitFor();
  await page.locator("img.thumbs-gray").first().click();
  await page.locator(".like-text").first().getByText("1", { exact: true }).waitFor();
  assert(liked);
  await page.getByPlaceholder("Add a public comment...").fill("Browser smoke comment");
  await page.getByRole("button", { name: "COMMENT", exact: true }).click();
  await page.getByText("Could not post your comment. Please try again.").waitFor();
  assert.equal(await page.getByPlaceholder("Add a public comment...").inputValue(), "Browser smoke comment");
  await page.getByRole("button", { name: "COMMENT", exact: true }).click();
  await page.getByText("Browser smoke comment", { exact: true }).waitFor();
  assert(commented);

  // Upload is a real dialog: Escape/backdrop close it; a draft requires consent.
  const uploadLink = page.getByRole("link", { name: "Upload a video", exact: true });
  await uploadLink.click();
  await page.waitForURL("**/upload");
  const dialog = page.getByRole("dialog", { name: "Upload a video" });
  await dialog.waitFor();
  assert.equal(await themeColor(".upload-form-details"), "rgb(33, 33, 33)");
  await page.keyboard.press("Escape");
  await page.waitForURL("**/videos/1");
  await uploadLink.click();
  await dialog.waitFor();
  await page.mouse.click(6, 90);
  await page.waitForURL("**/videos/1");
  await uploadLink.click();
  await dialog.waitFor();
  await page.getByPlaceholder("Title (required)").fill("A draft");
  await page.getByRole("button", { name: "Close upload" }).click();
  await page.getByText("Discard this upload draft?").waitFor();
  await page.getByRole("button", { name: "KEEP EDITING" }).click();
  assert.equal(await page.getByPlaceholder("Title (required)").inputValue(), "A draft");
  await dialog.getByRole("button", { name: "CANCEL", exact: true }).click();
  await page.getByRole("button", { name: "DISCARD DRAFT" }).click();
  await page.waitForURL("**/videos/1");
  assert.equal(uploadAttempts, 0);
  await uploadLink.click();
  await page.waitForURL("**/upload");
  await dialog.waitFor();
  await page.locator("#file-upload").setInputFiles(path.join(root, "test/fixtures/files/viewtube-sample.webm"));
  await page.getByPlaceholder("Title (required)").fill("Browser upload");
  await page.getByPlaceholder("Description (required)").fill("Upload smoke");
  await page.getByRole("button", { name: "SUBMIT", exact: true }).click();
  await page.getByText("That file is too large.").waitFor();
  assert.equal(await page.getByPlaceholder("Title (required)").inputValue(), "Browser upload");
  await page.getByRole("button", { name: "SUBMIT", exact: true }).click();
  await page.waitForURL("**/videos/2");
  await page.getByText("Upload smoke", { exact: true }).waitFor();
  assert(uploaded);

  await page.locator(".signin-cont").click();
  await page.getByText("Sign out", { exact: true }).click();
  await page.waitForURL("**/");
  await page.getByText("Trending", { exact: true }).waitFor();
  assert(apiRequests.some((r) => r.verb === "DELETE" && r.endpoint === "/api/session"));

  // Navigate directly to the signup screen, ensuring it remains reachable.
  await page.goto("http://viewtube.test/signup");
  await page.getByText("Create your ViewTube Account", { exact: true }).waitFor();
  await assertAccountCentered(".signup-form", "rgb(15, 15, 15)");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await assertAccountCentered(".signup-form", "rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.getByPlaceholder("First name").fill("Test");
  await page.getByPlaceholder("Last name").fill("Viewer");
  await page.getByPlaceholder("Your email address").fill(user.email);
  await page.getByPlaceholder("Password").fill("test-password");
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/");
  await page.getByText("Recommended", { exact: true }).waitFor();
  assert(signedUp);

  // At a phone-sized viewport, the list, watch, and signup screens fit without horizontal scrolling.
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  assert(await fits(), "Home page overflows on mobile");
  await page.getByRole("button", { name: "Navigation" }).click();
  await page.locator("#navigation-drawer").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#navigation-drawer").waitFor({ state: "detached" });
  await page.getByText("Sample clip", { exact: true }).click();
  await page.getByText("A test clip").waitFor();
  assert(await fits(), "Watch page overflows on mobile");

  // Demo mode is explicitly read-only. Even direct links to write screens go back home.
  const writeCount = apiRequests.filter(r => r.verb !== "GET").length;
  await page.goto("http://viewtube.test/?demo=1#/upload");
  await page.getByText("Portfolio demo", { exact: false }).waitFor();
  await page.getByText("Sample clip", { exact: true }).click();
  await page.getByText("Comments are read-only in this demo.").waitFor();
  assert.equal(await page.getByRole("button", { name: "Like", exact: true }).isDisabled(), true);
  assert.equal(await page.locator('a[href="/signin"], a[href="/upload"]').count(), 0);
  assert.equal(apiRequests.filter(r => r.verb !== "GET").length, writeCount);
  assert(await fits(), "Demo watch page overflows on mobile");
  await page.goto("http://viewtube.test/signup");
  await page.getByText("Create your ViewTube Account", { exact: true }).waitFor();
  assert(await fits(), "Signup page overflows on mobile");
  await assertAccountCentered(".signup-form", "rgb(15, 15, 15)");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await assertAccountCentered(".signup-form", "rgb(255, 255, 255)");
  await page.setViewportSize({ width: 320, height: 480 });
  await assertAccountCentered(".signup-form", "rgb(255, 255, 255)", true);
  // Both demo modes reserve the banner space in the actual app layout.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("http://viewtube.test/?restricted=1");
  await page.getByText("Public demo", { exact: false }).waitFor();
  await page.getByText("Sample clip", { exact: true }).waitFor();
  const layout = () => page.evaluate(() => ({
    bannerBottom: document.querySelector(".demo-note").getBoundingClientRect().bottom,
    titleTop: document.querySelector(".title-splash").getBoundingClientRect().top,
    navTop: document.querySelector(".side-bar-links .side-bar-link-box")?.getBoundingClientRect().top
  }));
  let positions = await layout();
  assert(positions.titleTop >= positions.bannerBottom, "Restricted demo banner overlaps heading");
  assert(positions.navTop >= positions.bannerBottom, "Restricted demo banner overlaps first sidebar icon");
  await page.setViewportSize({ width: 320, height: 480 });
  positions = await layout();
  assert(positions.titleTop >= positions.bannerBottom, "Restricted mobile banner overlaps heading");
  await page.getByRole("button", { name: "Navigation" }).click();
  await page.locator("#navigation-drawer").waitFor();
  positions = await layout();
  assert(positions.navTop >= positions.bannerBottom, "Restricted mobile banner overlaps drawer");
  assert(await fits(), "Restricted mobile page overflows");
  assert.deepEqual(errors, []);
});
