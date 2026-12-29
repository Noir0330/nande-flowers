import assert from "node:assert/strict";
import test from "node:test";
import type { PercentCrop } from "react-image-crop";
import { imageCropOutput, initialImageCrop } from "./imageCrop";

test("the complete poster keeps its 4:5 ratio and all source pixels", () => {
  const crop = initialImageCrop(1080, 1350);
  const output = imageCropOutput(crop, 1080, 1350, 1200, 900, false);
  assert.deepEqual(output.pixels, { unit: "px", x: 0, y: 0, width: 1080, height: 1350 });
  assert.equal(output.width, 960);
  assert.equal(output.height, 1200);
});

test("a moved and resized freeform selection exports the selected source region without stretching", () => {
  const crop: PercentCrop = { unit: "%", x: 25, y: 10, width: 50, height: 60 };
  const output = imageCropOutput(crop, 1080, 1350, 1200, 900, false);
  assert.deepEqual(output.pixels, { unit: "px", x: 270, y: 135, width: 540, height: 810 });
  assert.equal(output.width, 540);
  assert.equal(output.height, 810);
});

test("landscape, portrait and square presets stay inside images of different orientations", () => {
  for (const [width, height] of [
    [1080, 1350],
    [1600, 600],
    [600, 1600],
    [600, 600],
  ]) {
    for (const aspect of [4 / 3, 3 / 4, 1]) {
      const crop = initialImageCrop(width, height, aspect);
      const output = imageCropOutput(crop, width, height, 1200, 900, true);
      assert.ok(crop.x >= 0 && crop.y >= 0);
      assert.ok(crop.x + crop.width <= 100.000001);
      assert.ok(crop.y + crop.height <= 100.000001);
      assert.ok(Math.abs(output.pixels.width / output.pixels.height - aspect) < 0.000001);
    }
  }
});

test("freeform crops limit the longest edge and never enlarge a small selection", () => {
  const large = imageCropOutput(initialImageCrop(5000, 3000), 5000, 3000, 1200, 900, false);
  assert.equal(large.width, 1200);
  assert.equal(large.height, 720);
  const small = imageCropOutput(initialImageCrop(320, 1000), 320, 1000, 1200, 900, false);
  assert.equal(small.width, 320);
  assert.equal(small.height, 1000);
});

test("fixed framing keeps the requested avatar output size", () => {
  const crop = initialImageCrop(1080, 1350, 1);
  const output = imageCropOutput(crop, 1080, 1350, 1024, 1024, true);
  assert.equal(output.width, 1024);
  assert.equal(output.height, 1024);
  assert.equal(output.pixels.width, output.pixels.height);
});
