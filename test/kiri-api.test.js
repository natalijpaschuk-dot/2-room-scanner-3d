const assert = require("assert");
const fs = require("fs");
const Kiri = require("../kiri-api.js");

function jsonResponse(payload, status) {
  const code = status || 200;
  return {
    ok: code >= 200 && code < 300,
    status: code,
    json: async () => payload
  };
}

function success(data) {
  return jsonResponse({ code: 0, msg: "success", ok: true, data });
}

async function main() {
  const balanceCalls = [];
  const balance = await Kiri.getBalance("kiri-test", async (url, init) => {
    balanceCalls.push({ url, init });
    return success({ balance: 10 });
  });
  assert.strictEqual(balance.balance, 10);
  assert.strictEqual(balanceCalls[0].url, Kiri.API_BASE + "/balance");
  assert.strictEqual(balanceCalls[0].init.headers.Authorization, "Bearer kiri-test");

  const photos = Array.from({ length: 20 }, (_, index) => new Blob(["photo" + index], { type: "image/jpeg" }));
  let uploadRequest;
  const uploaded = await Kiri.uploadPhotos("kiri-test", photos, {}, async (url, init) => {
    uploadRequest = { url, init };
    return success({ serialize: "abc123", calculateType: 1 });
  });
  assert.strictEqual(uploaded.serialize, "abc123");
  assert.strictEqual(uploadRequest.url, Kiri.API_BASE + "/photo/image");
  assert.strictEqual(uploadRequest.init.method, "POST");
  const form = uploadRequest.init.body;
  assert.strictEqual(form.getAll("imagesFiles").length, 20);
  assert.strictEqual(form.get("modelQuality"), "1");
  assert.strictEqual(form.get("textureQuality"), "1");
  assert.strictEqual(form.get("fileFormat"), "glb");
  assert.strictEqual(form.get("isMask"), "0");
  assert.strictEqual(form.get("textureSmoothing"), "0");

  await assert.rejects(() => Kiri.uploadPhotos("kiri-test", photos.slice(0, 19), {}, async () => success({})), /At least 20 photos/);

  const statuses = [];
  let statusCalls = 0;
  const model = await Kiri.waitForModel("kiri-test", "abc123", {
    intervalMs: 0,
    maxAttempts: 5,
    onStatus: state => statuses.push(state.status),
    fetchImpl: async url => {
      if (url.includes("getStatus")) {
        statusCalls++;
        return success({ serialize: "abc123", status: statusCalls === 1 ? 3 : 2 });
      }
      if (url.includes("getModelZip")) {
        return success({ serialize: "abc123", modelUrl: "https://example.com/model.zip" });
      }
      throw new Error("Unexpected URL " + url);
    }
  });
  assert.strictEqual(model.modelUrl, "https://example.com/model.zip");
  assert.deepStrictEqual(statuses, [3, 2]);

  await assert.rejects(() => Kiri.waitForModel("kiri-test", "abc123", {
    intervalMs: 0,
    maxAttempts: 2,
    fetchImpl: async () => success({ serialize: "abc123", status: 1 })
  }), /Model generation failed/);

  await assert.rejects(() => Kiri.getBalance("bad-key", async () => jsonResponse({
    code: 401,
    msg: "Unauthorized",
    ok: false
  }, 401)), /Unauthorized/);

  const html = fs.readFileSync(__dirname + "/../kiri-room-scanner.html", "utf8");
  assert(!html.includes('<script src="kiri-api.js"></script>'));
  assert(html.includes("root.KiriAPI = factory()"));

  console.log("kiri-api tests passed");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
