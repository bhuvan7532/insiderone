import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

const directories = [];

async function startTestServer() {
  const directory = await mkdtemp(join(tmpdir(), "job-board-"));
  directories.push(directory);
  const savedPath = join(directory, "saved-jobs.json");
  const server = createApp({ savedJobsPath: savedPath });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, server, savedPath };
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

test("POST saves a known job and GET returns its full details", async () => {
  const app = await startTestServer();
  try {
    const response = await fetch(`${app.base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: "j1" })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).job.id, "j1");
    const saved = await fetch(`${app.base}/api/saved`);
    assert.deepEqual((await saved.json()).map((job) => job.id), ["j1"]);
  } finally { await new Promise((resolve) => app.server.close(resolve)); }
});

test("saving the same job twice keeps one copy", async () => {
  const app = await startTestServer();
  try {
    for (let i = 0; i < 2; i++) await fetch(`${app.base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: "j1" })
    });
    assert.deepEqual(JSON.parse(await readFile(app.savedPath, "utf8")), ["j1"]);
  } finally { await new Promise((resolve) => app.server.close(resolve)); }
});

test("unknown jobs and malformed requests return clear client errors", async () => {
  const app = await startTestServer();
  try {
    const unknown = await fetch(`${app.base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: "missing" })
    });
    assert.equal(unknown.status, 404);
    assert.match((await unknown.json()).error, /not found/i);
    const invalid = await fetch(`${app.base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({})
    });
    assert.equal(invalid.status, 400);
  } finally { await new Promise((resolve) => app.server.close(resolve)); }
});

test("DELETE removes a saved job", async () => {
  const app = await startTestServer();
  try {
    await fetch(`${app.base}/api/saved`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: "j1" })
    });
    const deleted = await fetch(`${app.base}/api/saved/j1`, { method: "DELETE" });
    assert.equal(deleted.status, 200);
    assert.deepEqual((await deleted.json()).saved, []);
    assert.deepEqual(await (await fetch(`${app.base}/api/saved`)).json(), []);
  } finally { await new Promise((resolve) => app.server.close(resolve)); }
});

test("saved jobs persist across server restarts", async () => {
  const first = await startTestServer();
  await fetch(`${first.base}/api/saved`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: "j2" })
  });
  await new Promise((resolve) => first.server.close(resolve));
  const second = createApp({ savedJobsPath: first.savedPath });
  await new Promise((resolve) => second.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${second.address().port}/api/saved`);
    assert.deepEqual((await response.json()).map((job) => job.id), ["j2"]);
  } finally { await new Promise((resolve) => second.close(resolve)); }
});
