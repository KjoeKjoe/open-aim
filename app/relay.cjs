module.exports = function relay(doc, create) {
  const ch = new BroadcastChannel("relay-five");
  let level = 1,
    match = create("Normal"),
    state = match.state(),
    slots = [],
    delay = 0,
    held = false,
    site,
    paths,
    round = 0;
  const config = ["Easy", "Normal", "Hard"];
  ch.onmessage = ({ data }) => {
    if (config.includes(data.level)) level = config.indexOf(data.level);
    if (typeof data.held === "boolean") held = data.held;
  };
  ch.postMessage({ ready: true });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const eye = (p, h = 1.35) => ({ ...p, y: p.y + h });
  const send = (type, value) => (state = match.send(type, value));
  const maps = [
    [
      { x: 17.9, y: 1, z: -63.6 },
      { x: 5.5, y: 2, z: -99.8 },
    ],
    [
      { x: -56.7, y: 1, z: -65 },
      { x: -55.8, y: 3.3, z: -113.7 },
    ],
  ];
  // Flood outward from the objective using the native ground and sight queries.
  function field(origin, ground, wall) {
    const grid = new Map(),
      queue = [],
      key = (x, z) =>
        Math.round(x - origin.x) + Math.round(z - origin.z) * 1000;
    function add(p, parent) {
      const item = { ...p, parent };
      grid.set(key(p.x, p.z), item);
      queue.push(item);
    }
    const y = ground?.(origin.x, origin.z, origin.y + 0.5, 0.5, 8) ?? origin.y;
    add({ ...origin, y }, null);
    let head = 0;
    return {
      expand() {
        for (let count = 0; count < 12 && head < queue.length; count++) {
          const p = queue[head++];
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const x = p.x + dx,
              z = p.z + dz;
            if (
              grid.has(key(x, z)) ||
              Math.abs(x - origin.x) > 28 ||
              Math.abs(z - origin.z) > 56
            )
              continue;
            const y = ground?.(x, z, p.y + 0.5, 0.6, 2);
            if (!Number.isFinite(y) || Math.abs(y - p.y) > 0.75) continue;
            const q = { x, y, z };
            if (!wall(eye(p, 0.8), eye(q, 0.8)) && !wall(eye(p), eye(q)))
              add(q, p);
          }
        }
      },
      at(p) {
        return grid.get(key(p.x, p.z));
      },
      size() {
        return grid.size;
      },
    };
  }
  const id = (o) => Number(o.spawnerId.split("-")[1]);
  function start(p, bots, ground, wall, t) {
    send("start");
    round = state.score[0] + state.score[1] + 1;
    site = (round - 1) % 2;
    const ends = maps[site];
    paths = field(ends[1], ground, wall);
    slots = [p, ...bots.slice().sort((a, b) => id(a) - id(b))].map((o, i) => {
      const side = +(i >= 5),
        attack = side === state.attackers;
      const base = ends[attack ? 0 : 1],
        pos = {
          ...base,
          x: base.x + [0, -1, 1, -2, 2][i % 5],
          z: base.z + (i % 5 > 2 ? 1 : 0),
        };
      pos.y = ground?.(pos.x, pos.z, base.y + 0.5, 0.5, 4) ?? base.y;
      Object.assign(o.position, pos);
      if (i) {
        o.alive = o.visible = true;
        o.bornTick = t;
        o.health = 100;
        delete o.killedTick;
        Object.assign(o.offset, { x: 0, y: 0, z: 0 });
      } else {
        p.health = 100;
        p.yaw = attack ? 0 : Math.PI;
        p.pitch = 0;
        if (p.velocity) Object.assign(p.velocity, { x: 0, y: 0, z: 0 });
      }
      return {
        o,
        i,
        side,
        attack,
        pos: o.position,
        hp: 100,
        wait: 0.7 + Math.random(),
        progress: 0,
      };
    });
  }
  function step(p, bots, dt, wall, ground, t, events) {
    if (!slots.length) {
      if (bots.length !== 9) return;
      start(p, bots, ground, wall, t);
    }
    for (const s of slots) s.pos = s.o.position;
    if (slots[0].death) Object.assign(p.position, slots[0].death);
    const goal = maps[site][1];
    function out(s) {
      if (!s.hp) return;
      s.hp = 0;
      s.death = { ...s.pos };
      if (s.i) {
        s.o.alive = s.o.visible = false;
        s.o.killedTick = t;
      }
      send("out", s.i);
    }
    if (state.phase === "ready") {
      if ((delay += dt) > 3) {
        delay = 0;
        for (const s of slots.slice(1)) if (!bots.includes(s.o)) bots.push(s.o);
        start(p, bots, ground, wall, t);
      }
    } else if (state.phase !== "finished") {
      paths.expand();
      send("elapsed", dt);
      for (const s of slots) {
        if (!s.hp || !["live", "linked"].includes(state.phase)) continue;
        if (s.i && Number.isFinite(s.o.health) && s.o.health > 0)
          s.hp = Math.min(s.hp, s.o.health);
        if (s.i && !s.o.alive) {
          out(s);
          continue;
        }
        const linked = state.phase === "linked",
          near = dist(s.pos, goal) < 3.5;
        const opposed = slots.some(
          (v) =>
            v.hp &&
            v.side !== s.side &&
            ((linked && dist(v.pos, goal) < 4) ||
              (dist(v.pos, s.pos) < 15 && !wall(eye(s.pos), eye(v.pos)))),
        );
        if (near && s.attack !== linked && (s.i ? !opposed : held)) {
          s.progress += dt;
          if (s.progress >= (linked ? 4 : 2)) {
            send(linked ? "break" : "link", site ? "B" : "A");
            for (const v of slots) v.progress = 0;
          }
          continue;
        }
        s.progress = 0;
        if (!s.i) continue;
        s.wait -= dt;
        if (t % 10 === s.i || !s.enemy?.hp) {
          s.enemy = slots
            .filter(
              (v) =>
                v.hp &&
                v.side !== s.side &&
                dist(v.pos, s.pos) < 40 &&
                !wall(eye(s.pos), eye(v.pos)),
            )
            .sort((a, b) => dist(a.pos, s.pos) - dist(b.pos, s.pos))[0];
        }
        const target = s.enemy;
        if (target) {
          s.o.yaw = Math.atan2(s.pos.x - target.pos.x, s.pos.z - target.pos.z);
          if (s.wait <= 0) {
            const skill = s.side ? level : 1;
            s.wait = [0.9, 0.65, 0.5][skill] * (s.attack ? 0.77 : 1.13);
            if (Math.random() < [0.25, 0.44, 0.62][skill]) {
              target.hp = Math.max(1, target.hp - 25);
              if (target.hp === 1) out(target);
              else target.o.health = target.hp;
              target.hit = t;
            }
          }
        } else {
          s.wait = Math.max(s.attack ? 0.24 : 0.5, s.wait);
          if ((s.attack || linked || dist(s.pos, goal) > 5) && !near) {
            const node = paths.at(s.pos);
            let dest = node?.parent || node;
            if (dest) {
              const offset = ((s.i % 5) - 2) * 0.24;
              const alt = {
                ...dest,
                x: dest.x + offset,
                z: dest.z + Math.abs(offset),
              };
              if (!wall(eye(s.pos), eye(alt)) && paths.at(alt)) dest = alt;
            }
            if (dest) {
              const f = Math.min(
                1,
                (dt * (2.9 + 0.3 * (s.i % 5))) /
                  Math.max(0.001, dist(dest, s.pos)),
              );
              for (const k of ["x", "y", "z"])
                s.pos[k] += (dest[k] - s.pos[k]) * f;
            }
          }
        }
      }
    }
    if (t % 12 === 0)
      ch.postMessage({
        state: { ...state, difficulty: config[level] },
        round,
        level,
        goal,
        site,
        hit: t - slots[0].hit < 23,
        yaw: p.yaw,
        units: slots.map((s) => ({
          x: s.pos.x,
          z: s.pos.z,
          hp: s.hp,
          progress: s.progress,
        })),
      });
  }
  return {
    step,
    canHit: (key) =>
      state.phase !== "finished" &&
      state.phase !== "ready" &&
      !!slots[0]?.hp &&
      slots.slice(5).some((s) => s.hp && s.o.id === key),
  };
};
