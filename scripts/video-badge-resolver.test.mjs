import assert from "node:assert/strict";
import test from "node:test";
import {
  detectDolbyCinema,
  isDolbyAtmosAudio,
  isDolbyAudioCertified,
  parseMediaInfoVideoMeta,
} from "../src/utils/videoBadgeResolver.ts";

test("detects Dolby Vision Profile 5 from real MediaInfo text", () => {
  const sample = `
General
Complete name : dolby-vision-art.mp4

Video
ID : 1
Format : HEVC
HDR format : Dolby Vision, Version 1.0, Profile 5, dvhe.05.09, BL+RPU, no metadata compression
Codec ID : dvhe
Color primaries : BT.2020
Transfer characteristics : PQ
Matrix coefficients : IPT-PQ-C2
Profile : 5

Audio
ID : 2
Format : E-AC-3 JOC
`;
  const meta = parseMediaInfoVideoMeta(sample);
  assert.ok(meta);
  assert.equal(meta.isDolbyVision, true);
  assert.equal(meta.dolbyVisionProfile, 5);
  assert.equal(meta.isHdr10Plus, false);
});

test("detects HDR10+ from SMPTE ST 2094 MediaInfo metadata", () => {
  const sample = `
General
Complete name : movie.mkv

Video
ID : 1
Format : HEVC
HDR format : SMPTE ST 2094 App 4, Version 1, HDR10+ Profile B compatible
HDR format/Compatibility : HDR10
Color primaries : BT.2020
Transfer characteristics : PQ
`;
  const meta = parseMediaInfoVideoMeta(sample);
  assert.ok(meta);
  assert.equal(meta.isHdr10Plus, true);
  assert.equal(meta.isDolbyVision, false);
  assert.equal(meta.isHdr10, false);
});

test("Dolby Cinema requires BOTH Dolby Vision video AND Dolby audio (never audio-only)", () => {
  assert.equal(
    detectDolbyCinema({ hasVideo: true, isDolbyVision: true, audioCodec: "eac3", audioHint: "Dolby Atmos" }),
    true,
  );
  assert.equal(
    detectDolbyCinema({ hasVideo: true, isDolbyVision: true, audioCodec: "truehd", audioHint: "Dolby TrueHD" }),
    true,
  );
  assert.equal(
    detectDolbyCinema({ hasVideo: true, isDolbyVision: true, audioCodec: "ac3", audioHint: "" }),
    true,
  );
  // Audio-only must NEVER trigger Dolby Cinema
  assert.equal(
    detectDolbyCinema({ hasVideo: false, isDolbyVision: true, audioCodec: "truehd", audioHint: "Dolby Atmos" }),
    false,
  );
  // Non-Dolby audio must NOT trigger Dolby Cinema
  assert.equal(
    detectDolbyCinema({ hasVideo: true, isDolbyVision: true, audioCodec: "dts", audioHint: "DTS-HD Master Audio" }),
    false,
  );
  // Non-DV video (e.g. HDR10+) must NOT trigger Dolby Cinema
  assert.equal(
    detectDolbyCinema({ hasVideo: true, isDolbyVision: false, audioCodec: "truehd", audioHint: "Dolby Atmos" }),
    false,
  );
});

test("isDolbyAudioCertified & isDolbyAtmosAudio truth table", () => {
  assert.equal(isDolbyAudioCertified("ac3", ""), true);
  assert.equal(isDolbyAudioCertified("eac3", "E-AC-3 JOC"), true);
  assert.equal(isDolbyAudioCertified("aac", ""), false);
  assert.equal(isDolbyAtmosAudio("eac3", "E-AC-3 JOC"), true);
  assert.equal(isDolbyAtmosAudio("truehd", "Dolby Atmos"), true);
  assert.equal(isDolbyAtmosAudio("ac3", "Dolby Digital"), false);
});
