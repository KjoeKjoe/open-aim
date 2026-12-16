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
