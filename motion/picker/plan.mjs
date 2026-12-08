// Writes the plan of an item as a file. Usage: node picker/plan.mjs <item.json> <plan.json> [day] [history.json] [--end A|B] [--theme name]
// `--end` and `--theme` are for lab tests only (to see both endings, or one news in a given look); the engine never passes them.
import fs from "node:fs";
import { pick } from "./pick.mjs";
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : null; };
const end = flag("end");
const theme = flag("theme");
const [file, out, dayArg, histFile] = args;
const item = JSON.parse(fs.readFileSync(file, "utf8"));
const history = histFile ? JSON.parse(fs.readFileSync(histFile, "utf8")) : [];
const plan = pick(item, history, dayArg ?? item.day);
if (plan.ok && (end || theme)) {
  const { createRequire } = await import("node:module");
  const api = createRequire(import.meta.url)("./clip-api.cjs");
  if (theme) plan.theme = theme;
  if (end) {
    plan.end = end;
    plan.frames.end = api.endFrames[end];
    plan.frames.total = plan.frames.body + plan.frames.end;
    plan.seconds = Math.round((plan.frames.total / 30) * 10) / 10;
  }
  plan.labOverride = { ...(end ? { end } : {}), ...(theme ? { theme } : {}) };
}
fs.writeFileSync(out, JSON.stringify(plan, null, 1));
console.log(plan.ok ? `${out}: ${plan.theme}, ending ${plan.end}, ${plan.seconds} s, ${plan.techniques.join(" ")}` : plan.reason);
process.exit(plan.ok ? 0 : 2);
