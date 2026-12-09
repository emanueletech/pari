// Usage: node scripts/initdata.mjs <userId> <firstName> [chatInstance] [startParam]
// Prints initData signed with the test token (for local testing only).
import { createHmac } from "node:crypto";
const [id, name, chat, start] = process.argv.slice(2);
const token = process.env.BOT_TOKEN ?? "123456:TEST-token";
const p = { user: JSON.stringify({ id: Number(id), first_name: name, language_code: "it", allows_write_to_pm: process.env.DM === "1" }), auth_date: String(Math.floor(Date.now() / 1000)) };
if (chat) Object.assign(p, { chat_instance: chat, chat_type: "supergroup" });
if (start) p.start_param = start;
const dcs = Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join("\n");
const secret = createHmac("sha256", "WebAppData").update(token).digest();
const hash = createHmac("sha256", secret).update(dcs).digest("hex");
console.log(new URLSearchParams({ ...p, hash }).toString());
