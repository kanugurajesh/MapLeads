// Builds out/mapleads-demo.mp4 from the frames and timeline written by record.mjs.
// Frames arrive only when the screen changes, so each one is held until the next; waits marked as
// "fast" segments in the timeline are sped up so each lasts about `target` seconds.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("out");
// TIMELINE / FRAMES_DIR pick a spliced take, e.g. TIMELINE=timeline_v2.json FRAMES_DIR=frames_v2.
const tl = JSON.parse(fs.readFileSync(path.join(OUT, process.env.TIMELINE ?? "timeline.json"), "utf8"));
const start = tl.markers.find((m) => m.name === "start").t;
const end = tl.markers.find((m) => m.name === "end").t;
const segs = tl.segments.map((s) => ({ ...s, f: s.cut ? Infinity : Math.max(1.5, (s.end - s.start) / s.target) }));
for (const s of segs) console.log(s.cut ? `cut: ${(s.end - s.start).toFixed(1)}s` : `fast segment: ${(s.end - s.start).toFixed(1)}s → ${((s.end - s.start) / s.f).toFixed(1)}s (×${s.f.toFixed(1)})`);

/** Playback rate at recording time t: 0 inside a cut, 1/f inside a fast segment, else 1. */
const rateAt = (t) => {
  let f = 1;
  for (const s of segs) if (t >= s.start && t < s.end) f = Math.max(f, s.f);
  return 1 / f;
};
const bps = [...new Set([start, end, ...segs.flatMap((s) => [s.start, s.end])])]
  .filter((x) => x >= start && x <= end)
  .sort((a, b) => a - b);
/** Output time for a recording time, with fast segments compressed and cuts removed. */
const out = (t) => {
  let v = 0;
  for (let i = 0; i < bps.length - 1 && bps[i] < t; i++) {
    const a = bps[i];
    const b = Math.min(bps[i + 1], t);
    v += (b - a) * rateAt((a + bps[i + 1]) / 2);
  }
  return v;
};

const frames = tl.frames.filter((f) => f.t <= end);
// The first frame shown is the last one at or before "start".
const firstIdx = Math.max(0, frames.findLastIndex((f) => f.t <= start));
const lines = [];
for (let i = firstIdx; i < frames.length; i++) {
  const t0 = Math.max(frames[i].t, start);
  const t1 = i + 1 < frames.length ? frames[i + 1].t : end;
  const d = out(t1) - out(t0);
  if (d <= 0) continue;
  lines.push(`file '${path.join(OUT, process.env.FRAMES_DIR ?? "frames", frames[i].file).replace(/\\/g, "/")}'`, `duration ${d.toFixed(5)}`);
}
lines.push(lines.at(-2)); // concat demuxer needs the last file repeated
const list = path.join(OUT, "frames.txt");
fs.writeFileSync(list, lines.join("\n"));

const total = out(end);
const mp4 = path.join(OUT, "mapleads-demo.mp4");
console.log(`rendering ${total.toFixed(1)}s of video…`);
execFileSync(
  "ffmpeg",
  [
    "-y", "-loglevel", "error",
    "-f", "concat", "-safe", "0", "-i", list,
    "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
    "-vf", `fps=30,scale=1920:1080:flags=lanczos,fade=t=in:st=0:d=0.5,fade=t=out:st=${(total - 0.8).toFixed(2)}:d=0.8,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-profile:v", "high", "-r", "30",
    "-c:a", "aac", "-b:a", "128k", "-shortest",
    "-movflags", "+faststart",
    "-t", total.toFixed(2),
    mp4,
  ],
  { stdio: "inherit" },
);
console.log(`wrote ${mp4} (${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB)`);
