import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildKey, buildPublicUrl } from "../src/storage.js";

describe("buildKey", () => {
  it("generates key with hash prefix directory", () => {
    const buffer = Buffer.from("test content");
    const key = buildKey(buffer, ".png", "blog");
    assert.match(key, /^blog\/[0-9a-f]{2}\/[0-9a-f]{32}\.png$/);
  });

  it("uses custom prefix", () => {
    const buffer = Buffer.from("test content");
    const key = buildKey(buffer, ".jpg", "assets");
    assert.match(key, /^assets\/[0-9a-f]{2}\/[0-9a-f]{32}\.jpg$/);
  });

  it("produces same key for same content", () => {
    const buffer = Buffer.from("same content");
    const key1 = buildKey(buffer, ".png", "blog");
    const key2 = buildKey(buffer, ".png", "blog");
    assert.equal(key1, key2);
  });

  it("produces different keys for different content", () => {
    const key1 = buildKey(Buffer.from("content a"), ".png", "blog");
    const key2 = buildKey(Buffer.from("content b"), ".png", "blog");
    assert.notEqual(key1, key2);
  });
});

describe("buildPublicUrl", () => {
  it("builds URL from domain and key", () => {
    const url = buildPublicUrl("img.example.com", "blog/4e/4ea7a.png");
    assert.equal(url, "https://img.example.com/blog/4e/4ea7a.png");
  });
});
