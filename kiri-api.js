(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.KiriAPI = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const API_BASE = "https://api.kiriengine.app/api/v1/open";

  async function request(apiKey, path, options, fetchImpl) {
    if (!apiKey) throw new Error("API key is required");
    const fetcher = fetchImpl || fetch;
    const headers = { Authorization: `Bearer ${apiKey}` };
    const init = { method: options.method || "GET", headers };
    if (options.body) {
      init.body = options.body;
    }
    const response = await fetcher(API_BASE + path, init);
    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      throw new Error(`HTTP ${response.status}: invalid JSON response`);
    }
    if (!response.ok || payload.code !== 0 || payload.ok === false) {
      const message = payload.msg || payload.message || `HTTP ${response.status}`;
      throw new Error(message + (payload.code != null ? ` (code ${payload.code})` : ""));
    }
    return payload.data;
  }

  async function getBalance(apiKey, fetchImpl) {
    return request(apiKey, "/balance", { method: "GET" }, fetchImpl);
  }

  async function uploadPhotos(apiKey, photos, options, fetchImpl) {
    if (!Array.isArray(photos) || photos.length < 20) {
      throw new Error("At least 20 photos are required");
    }
    if (photos.length > 300) {
      throw new Error("No more than 300 photos are allowed");
    }
    const settings = options || {};
    const form = new FormData();
    photos.forEach((photo, index) => {
      form.append("imagesFiles", photo, `room_${String(index + 1).padStart(3, "0")}.jpg`);
    });
    form.append("modelQuality", String(settings.modelQuality == null ? 1 : settings.modelQuality));
    form.append("textureQuality", String(settings.textureQuality == null ? 1 : settings.textureQuality));
    form.append("fileFormat", settings.fileFormat || "glb");
    form.append("isMask", String(settings.isMask == null ? 0 : settings.isMask));
    form.append("textureSmoothing", String(settings.textureSmoothing == null ? 0 : settings.textureSmoothing));
    return request(apiKey, "/photo/image", { method: "POST", body: form }, fetchImpl);
  }

  async function getStatus(apiKey, serialize, fetchImpl) {
    return request(apiKey, `/model/getStatus?serialize=${encodeURIComponent(serialize)}`, { method: "GET" }, fetchImpl);
  }

  async function getModelZip(apiKey, serialize, fetchImpl) {
    return request(apiKey, `/model/getModelZip?serialize=${encodeURIComponent(serialize)}`, { method: "GET" }, fetchImpl);
  }

  async function waitForModel(apiKey, serialize, options) {
    const settings = options || {};
    const intervalMs = settings.intervalMs == null ? 10000 : settings.intervalMs;
    const maxAttempts = settings.maxAttempts == null ? 360 : settings.maxAttempts;
    const fetcher = settings.fetchImpl || fetch;
    const onStatus = settings.onStatus || function () {};
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const state = await getStatus(apiKey, serialize, fetcher);
      onStatus(state);
      if (state.status === 1) throw new Error("Model generation failed");
      if (state.status === 2 || state.status === 4) {
        const model = await getModelZip(apiKey, serialize, fetcher);
        if (!model.modelUrl) throw new Error("Model URL is missing");
        return model;
      }
      if (attempt < maxAttempts - 1) {
        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }
    }
    throw new Error("Timeout while waiting for the model");
  }

  return { API_BASE, getBalance, uploadPhotos, getStatus, getModelZip, waitForModel };
});
