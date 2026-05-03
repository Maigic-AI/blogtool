import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isLocalPath, extractLocalImagePaths, replaceImagePath } from "../src/markdown.js";

describe("isLocalPath", () => {
  it("returns true for relative paths", () => {
    assert.equal(isLocalPath("./images/test.png"), true);
    assert.equal(isLocalPath("images/test.jpg"), true);
    assert.equal(isLocalPath("../assets/photo.webp"), true);
  });

  it("returns false for http URLs", () => {
    assert.equal(isLocalPath("http://example.com/img.png"), false);
    assert.equal(isLocalPath("https://img.example.com/blog/test.png"), false);
  });

  it("returns false for protocol-relative URLs", () => {
    assert.equal(isLocalPath("//cdn.example.com/img.png"), false);
  });

  it("returns false for data URIs", () => {
    assert.equal(isLocalPath("data:image/png;base64,abc123"), false);
  });

  it("returns false for empty strings", () => {
    assert.equal(isLocalPath(""), false);
    assert.equal(isLocalPath("   "), false);
  });
});

describe("extractLocalImagePaths", () => {
  it("extracts markdown image syntax", () => {
    const md = "![alt](./images/test.png)";
    assert.deepEqual(extractLocalImagePaths(md), ["./images/test.png"]);
  });

  it("extracts HTML img tags", () => {
    const md = '<img src="./images/test.png" alt="test">';
    assert.deepEqual(extractLocalImagePaths(md), ["./images/test.png"]);
  });

  it("extracts multiple images", () => {
    const md = "![a](img1.png)\n\n![b](img2.jpg)\n\n<img src=\"img3.gif\">";
    const paths = extractLocalImagePaths(md);
    assert.deepEqual(paths.sort(), ["img1.png", "img2.jpg", "img3.gif"].sort());
  });

  it("deduplicates identical paths", () => {
    const md = "![a](img.png)\n\n![b](img.png)";
    assert.deepEqual(extractLocalImagePaths(md), ["img.png"]);
  });

  it("ignores remote URLs", () => {
    const md = "![a](https://example.com/img.png)\n\n<img src=\"http://cdn.com/img.jpg\">";
    assert.deepEqual(extractLocalImagePaths(md), []);
  });

  it("handles mixed local and remote", () => {
    const md = "![local](./local.png)\n\n![remote](https://example.com/remote.png)";
    assert.deepEqual(extractLocalImagePaths(md), ["./local.png"]);
  });
});

describe("replaceImagePath", () => {
  it("replaces markdown image path", () => {
    const md = "![alt](./old.png)";
    const result = replaceImagePath(md, "./old.png", "https://cdn.example.com/new.png");
    assert.equal(result, "![alt](https://cdn.example.com/new.png)");
  });

  it("replaces HTML img src", () => {
    const md = '<img src="./old.png" alt="test">';
    const result = replaceImagePath(md, "./old.png", "https://cdn.example.com/new.png");
    assert.equal(result, '<img src="https://cdn.example.com/new.png" alt="test">');
  });

  it("replaces all occurrences", () => {
    const md = "![a](img.png)\n\n![b](img.png)";
    const result = replaceImagePath(md, "img.png", "https://cdn.example.com/img.png");
    assert.equal(result, "![a](https://cdn.example.com/img.png)\n\n![b](https://cdn.example.com/img.png)");
  });

  it("does not replace non-matching paths", () => {
    const md = "![a](other.png)";
    const result = replaceImagePath(md, "target.png", "https://cdn.example.com/target.png");
    assert.equal(result, "![a](other.png)");
  });

  it("handles paths with special characters", () => {
    const md = "![a](./images/test (1).png)";
    const result = replaceImagePath(md, "./images/test (1).png", "https://cdn.example.com/test.png");
    assert.equal(result, "![a](https://cdn.example.com/test.png)");
  });
});
