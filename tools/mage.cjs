const fs = require("fs");
const d = JSON.parse(fs.readFileSync("data/spells.json", "utf8"));
const s = d.spells.find(x => x.name === "Волшебная рука");
fs.writeFileSync("ref/mage.json", JSON.stringify({ range: s.range, art: s.art.slice(0,120), body: s.body }, null, 1), "utf8");
