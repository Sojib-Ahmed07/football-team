import { describe, expect, it } from "vitest";
import { signCloudinaryParams } from "./cloudinary-sign";
import { cloudinaryTransform } from "./cloudinary-url";

describe("cloudinary", () => {
  it("matches Cloudinary's documented signature example", () => {
    // https://cloudinary.com/documentation/authentication_signatures
    const sig = signCloudinaryParams(
      { eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 },
      "abcd",
    );
    expect(sig).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("adds a transformation to a delivery URL", () => {
    expect(
      cloudinaryTransform("https://res.cloudinary.com/demo/image/upload/v1/players/x.jpg", "c_fill,w_96,h_96"),
    ).toBe("https://res.cloudinary.com/demo/image/upload/c_fill,w_96,h_96/v1/players/x.jpg");
  });
});
