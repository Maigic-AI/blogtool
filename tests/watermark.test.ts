import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { applyWatermark } from "../src/watermark.js";

async function createTestImage(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 100, g: 100, b: 100 },
    },
  })
    .png()
    .toBuffer();
}

describe("applyWatermark", () => {
  it("returns original buffer when watermark options not provided (no imagePath)", async () => {
    const image = await createTestImage(800, 600);
    const result = await applyWatermark(image, "test.png", {
      imagePath: "./nonexistent.svg",
    });
    assert.equal(result, image);
  });

  it("returns original buffer for small images (below minImageSize)", async () => {
    const image = await createTestImage(200, 200);
    const result = await applyWatermark(image, "test.png", {
      imagePath: "./nonexistent.svg",
      minImageSize: 400,
    });
    assert.equal(result, image);
  });

  it("returns original buffer for non-image extensions", async () => {
    const content = Buffer.from("not an image");
    const result = await applyWatermark(content, "test.txt", {
      imagePath: "./logo.svg",
    });
    assert.equal(result, content);
  });

  it("returns original buffer for SVG files (skip watermark)", async () => {
    const content = Buffer.from("<svg></svg>");
    const result = await applyWatermark(content, "test.svg", {
      imagePath: "./logo.svg",
    });
    assert.equal(result, content);
  });
});
