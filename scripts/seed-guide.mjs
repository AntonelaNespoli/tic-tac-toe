import { readFileSync } from "node:fs";
const content = JSON.parse(
  readFileSync(new URL("../src/guide.json", import.meta.url), "utf8"),
);
const fields = Object.fromEntries(
  Object.entries(content).map(([k, stringValue]) => [k, { stringValue }]),
);
if (process.argv.includes("--print"))
  console.log(JSON.stringify({ fields }, null, 2));
else {
  const r = await fetch(
    "http://127.0.0.1:18282/v1/projects/demo-tictactoe/databases/(default)/documents/guides/tati",
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer owner",
      },
      body: JSON.stringify({ fields }),
    },
  );
  if (!r.ok) throw Error(r.statusText);
  console.log("Tati lista en el emulador");
}
