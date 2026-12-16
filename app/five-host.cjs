// Register a separate in-memory scene. Never rewrite the host drill or map files.
const code = "f155000000000005";
function register(set) {
  const id = "9da50a5d6e9f75a6",
    base = set.scenes[id];
  if (!base || set.scenes[code]) return;
  const doc = JSON.parse(base.doc),
    name = "Bind 5v5 · Relay";
  doc.meta.id = "relay-five";
  doc.meta.name = name;
  delete doc.rules.spawnerPick;
  doc.rules.duration = 3600;
  doc.blocks = [];
  doc.actors = doc.actors.slice(0, 1);
  doc.spawners = Array.from({ length: 9 }, (_, i) => ({
    ...doc.spawners[0],
    id: "relay-" + (i + 1),
    name: "Slot " + (i + 1),
    spawnDelay: [0, 0],
    position:
      i < 4
        ? {
            ...doc.playerSpawn.position,
            x: doc.playerSpawn.position.x + [-2, -1, 1, 2][i],
          }
        : doc.spawners[[0, 1, 2, 8, 12][i - 4]].position,
  }));
  const common = {
    name,
    shareCode: code,
    sceneKey: "set-" + code,
    description: "First to 13 · Four teammates and five opponents",
    blockCount: 0,
    docBytes: Buffer.byteLength(JSON.stringify(doc)),
  };
  set.scenes[code] = {
    ...base,
    ...common,
    sceneHash: code,
    doc: JSON.stringify(doc),
  };
  set.items.push({ ...set.items.find((i) => i.shareCode === id), ...common });
}
function patch(src) {
  // These anchors belong to Open Aim 1.5.4. Avoid a partially patched runtime after updates.
  for (const anchor of [
    "function nf(A,g){",
    "targetsExhausted(){",
    "return G},snapshot(){return{tick:U",
    "if(iA.some(aimCcGhost))",
  ]) {
    if (src.split(anchor).length !== 2) {
      console.warn("Unsupported 5v5 runtime", anchor);
      return src;
    }
  }
  const rules = require("./five.js").toString();
  return src
    .replace(
      "function nf(A,g){",
      'function nf(A,g){const relay=A.spawners?.some(o=>o.id==="relay-1")?(' +
        require("./relay.cjs").toString() +
        ")(A,(" +
        rules +
        ")):null;",
    )
    .replace("targetsExhausted(){", "targetsExhausted(){if(relay)return false;")
    .replace(
      "return G},snapshot(){return{tick:U",
      "relay?.step(n,iA,AA,ew,eD,U,G);return G},snapshot(){return{tick:U",
    )
    .replace(
      "if(iA.some(aimCcGhost))",
      "if(relay)eA=eA.filter(o=>relay.canHit(o.id));if(iA.some(aimCcGhost))",
    );
}
module.exports = { register, patch };
