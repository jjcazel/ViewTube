const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const origin = "http://127.0.0.1:" + (process.env.PORT || 10000);
const sample = fs.readFileSync(path.join(__dirname, "../fixtures/files/viewtube-sample.webm"));
let cookie = "", csrf = "";

async function request(endpoint, {method = "GET", body, json = false} = {}) {
  const u = new URL(endpoint, origin);
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (csrf) headers["X-CSRF-Token"] = csrf;
  if (json) headers["Content-Type"] = "application/json";
  const response = await fetch(new URL(u.pathname + u.search, origin), {
    method, headers, body: json ? JSON.stringify(body) : body, redirect: "manual"
  });
  const setCookie = response.headers.getSetCookie();
  if (setCookie.length) cookie = setCookie[0].split(";")[0];
  return response;
}

async function page() {
  const response = await request("/");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /window\.viewtubeRestrictedDemo\s*=\s*true/);
  csrf = html.match(/name="csrf-token" content="([^"]+)"/)[1];
}

async function login() {
  const response = await request("/api/session", {method:"POST", json:true,
    body:{user:{email:"viewtube-tester@example.test", password:process.env.VIEWTUBE_DEMO_TESTER_PASSWORD}}});
  assert.equal(response.status, 200);
  return response.json();
}

async function playback(video) {
  const redirect = await request(video.videoUrl);
  assert.equal(redirect.status, 302);
  const signed = new URL(redirect.headers.get("location"));
  assert.equal(signed.origin, "http://127.0.0.1:19000");
  assert.ok(signed.searchParams.has("X-Amz-Signature"));
  const result = await fetch(signed);
  assert.equal(result.status, 200);
  assert.match(result.headers.get("content-type"), /^video\/webm/);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), sample);
}

async function run() {
  await page();
  const rejected = await request("/api/users", {method:"POST",json:true,body:{user:{}}});
  assert.equal(rejected.status,403);
  assert.equal((await request("/api/videos", {method:"POST",json:true,body:{}})).status,401);
  const tester = await login();
  await page();
  const title = "CI durable tester video";
  const videos = Object.values(await (await request("/api/videos")).json());
  let record = videos.find(video => video.title === title);
  if (process.argv.includes("--after-restart")) {
    assert.ok(record, "Tester video must survive restart");
  } else {
    assert.ok(!record, "Fresh CI database expected");
    const form = new FormData();
    form.append("title",title);
    form.append("description","Synthetic fixture");
    form.append("video",new Blob([sample],{type:"video/webm"}),"sample.webm");
    const response = await request("/api/videos", {method:"POST",body:form});
    assert.equal(response.status,201);
    record = Object.values((await response.json()).video)[0];
  }
  assert.equal(record.creatorId,tester.id);
  await playback(record);
  const sampleVideo = videos.find(video => video.title === "ViewTube sample clip");
  assert.ok(sampleVideo);
  assert.equal((await request("/api/videos/" + sampleVideo.id, {method:"DELETE"})).status,403);
  assert.equal((await request("/api/session",{method:"DELETE"})).status,200);
  await page();
  assert.equal((await request("/api/videos/" + record.id,{method:"DELETE"})).status,401);
  await playback(record);
  console.log("Restricted production auth, private S3-style upload/playback and restart checks passed.");
}
run().catch(error=>{ console.error(error); process.exitCode=1; });
