// Prints the plan of an item. Usage: node picker/run.mjs <item.json> [day] [history.json]
import fs from "node:fs";
import { pick } from "./pick.mjs";
const [file, dayArg, histFile] = process.argv.slice(2);
const item = JSON.parse(fs.readFileSync(file, "utf8"));
const history = histFile ? JSON.parse(fs.readFileSync(histFile, "utf8")) : [];
const plan = pick(item, history, dayArg ?? item.day);
if (process.env.FULL) console.log(JSON.stringify(plan, null, 1));
else if (!plan.ok) console.log(plan.reason, plan.notes);
else console.log(`${plan.id} ${plan.lang} ${plan.theme} end ${plan.end} ${plan.seconds}s`, plan.parts.map((p) => `${p.technique}:${p.frames}`).join(" "), "\n  notes:", plan.notes.join(" | "));
