const create = require("./five.js"),
  assert = require("node:assert/strict");
for (const d of ["Easy", "Normal", "Hard"]) {
  const { send, state } = create(d);
  assert.equal(send("start").alive.flat().length, 10);
  send("link", "B");
  for (let i = 0; i < 5; i++) send("out", i);
  assert.equal(state().phase, "linked");
  assert.deepEqual(send("elapsed", 30).score, [1, 0]);
  send("start");
  send("link", "A");
  send("break");
  assert.deepEqual(state().score, [1, 1]);
  for (let i = 0; i < 10; i++) {
    send("start");
    send("elapsed", 90);
  }
  assert.equal(send("start").attackers, 1);
  for (let i = 0; i < 5; i++) send("out", i);
  send("start");
  send("elapsed", 90);
  send("start");
  for (let i = 0; i < 5; i++) send("out", i);
  assert.equal(send("start").phase, "finished");
  assert.deepEqual(state().score, [2, 13]);
}

const host = require("./five-host.cjs");
const fs = require("node:fs");
const training = require("./training-set.json");
const original = JSON.stringify(training.scenes["9da50a5d6e9f75a6"]);
const count = training.items.length;
host.register(training);
host.register(training);
assert.equal(training.items.length, count + 1);
assert.equal(JSON.stringify(training.scenes["9da50a5d6e9f75a6"]), original);
const scene = JSON.parse(training.scenes["f155000000000005"].doc);
assert.equal(scene.environment.map, "duality");
assert.equal(new Set(scene.spawners.map((s) => s.id)).size, 9);
assert.equal(scene.rules.playerMovable, true);
for (const dir of ["site/next/js", "site/_assets/r20261021-1/next/js"]) {
  const src = fs.readFileSync(__dirname + "/" + dir + "/CnrSARj_.js", "utf8");
  const patch = host.patch(src);
  assert(patch.includes("relay?.step("));
  assert(patch.includes("relay.canHit("));
}

let channel, latest;
const originalChannel = global.BroadcastChannel;
try {
  global.BroadcastChannel = class {
    constructor() {
      channel = this;
    }
    postMessage(frame) {
      latest = frame;
    }
  };
  const sim = require("./relay.cjs")(scene, create);
  const player = { position: {} };
  const bots = scene.spawners.map((s, i) => ({
    id: i,
    spawnerId: s.id,
    position: {},
    offset: {},
  }));
  channel.onmessage({ data: { level: "Hard" } });
  const step = (dt) =>
    sim.step(
      player,
      bots,
      dt,
      () => true,
      () => 2,
      12,
      [],
    );
  step(0.01);
  assert.equal(latest.state.difficulty, "Hard");
  assert.equal(sim.canHit(0), false);
  assert.equal(sim.canHit(4), true);
  Object.assign(player.position, latest.goal);
  channel.onmessage({ data: { held: true } });
  step(2.1);
  assert.equal(latest.state.phase, "linked");
  step(31);
  assert.deepEqual(latest.state.score, [1, 0]);
  step(3.1);
  step(0.01);
  assert.equal(latest.site, 1);
  assert.equal(latest.units.length, 10);
} finally {
  global.BroadcastChannel = originalChannel;
}
