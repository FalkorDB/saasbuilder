import assert from "node:assert/strict";
import { test } from "node:test";

import RegionIcon from "src/components/Region/RegionIcon";

import { getRegionFlag } from "./getRegionFlag";

test("returns the country flag for Azure regions", () => {
  assert.equal(getRegionFlag("eastus", "azure"), "🇺🇸");
  assert.equal(getRegionFlag("westeurope", "azure"), "🇳🇱");
  assert.equal(getRegionFlag("eastasia", "azure"), "🇭🇰");
  assert.equal(getRegionFlag("austriaeast", "azure"), "🇦🇹");
});

test("accepts the provider name in any case", () => {
  assert.equal(getRegionFlag("uksouth", "AZURE"), "🇬🇧");
});

test("falls back to the warning sign for an unknown Azure region", () => {
  assert.equal(getRegionFlag("unknownregion", "azure"), "⚠️");
});

test("keeps the AWS and GCP flags", () => {
  assert.equal(getRegionFlag("us-east-1", "aws"), "🇺🇸");
  assert.equal(getRegionFlag("us-central1", "gcp"), "🇺🇸");
});

test("shows Azure flags in the instances list icon", () => {
  assert.equal(RegionIcon({ region: "japaneast", provider: "azure" }), "🇯🇵");
});
