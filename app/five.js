(() => {
  function createMatch(difficulty) {
    if (!["Easy", "Normal", "Hard"].includes(difficulty))
      throw Error("Invalid difficulty");
    const score = [0, 0];
    let phase = "ready",
      alive,
      seconds,
      site = null;
    const attackers = () => Number(score[0] + score[1] >= 12);
    function state() {
      return {
        mapId: "duality",
        difficulty,
        score: [...score],
        phase,
        alive: alive?.map((row) => [...row]),
        seconds,
        site,
        attackers: attackers(),
      };
    }
    function win(side) {
      phase = ++score[side] === 13 ? "finished" : "ready";
    }
    function send(type, value) {
      const a = attackers();
      if (type === "start" && phase === "ready") {
        alive = [Array(5).fill(true), Array(5).fill(true)];
        phase = "live";
        seconds = 90;
        site = null;
      } else if (phase === "live" || phase === "linked") {
        if (
          type === "out" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value < 10
        ) {
          const side = Math.floor(value / 5);
          alive[side][value % 5] = false;
          if (!alive[side].some(Boolean) && (side !== a || phase === "live"))
            win(1 - side);
        } else if (
          type === "link" &&
          phase === "live" &&
          ["A", "B"].includes(value)
        ) {
          phase = "linked";
          site = value;
          seconds = 30;
        } else if (type === "break" && phase === "linked") win(1 - a);
        else if (type === "elapsed" && Number.isFinite(value) && value > 0) {
          seconds = Math.max(0, seconds - value);
          if (!seconds) win(phase === "linked" ? a : 1 - a);
        }
      }
      return state();
    }
    return { state, send };
  }
  if (typeof document === "undefined") {
    module.exports = createMatch;
    return;
  }
  if (window.openAimFive) return;
  const button = document.createElement("button"),
    panel = document.createElement("dialog");
  button.textContent = "5v5 · Bind";
  button.style.cssText =
    "position:fixed;left:22px;bottom:54px;background:#95fbe3;color:#132536;padding:10px 18px;border:0;cursor:pointer;z-index:99999";
  panel.style.cssText =
    "margin:auto;padding:28px;background:#112235;color:white;border:1px solid #587483;font:16px system-ui;max-width:380px";
  panel.innerHTML =
    '<form method="dialog"><strong>Bind · 5v5 setup</strong><p>You + 4 allies vs 5 opponents. First to 13. Switch sides after round 12.</p><label>Opponent difficulty <select style="color:black;background:white"><option>Easy</option><option selected>Normal</option><option>Hard</option></select></label><p>Alternate A and B. Hold F in the gold zone to link or break. Teal dots are allies, red dots are opponents. Use the match bar for HP and time.</p><button type="button" data-start style="padding:10px;background:#65efdb;color:black">Start match</button><p></p><button style="color:white;background:#345269;padding:8px">Close</button></form>';
  const select = panel.querySelector("select");
  let match = createMatch(select.value);
  window.openAimFive = {
    get match() {
      return match;
    },
  };
  select.onchange = () => {
    match = createMatch(select.value);
  };
  button.onclick = () => panel.showModal();
  const channel = new BroadcastChannel("relay-five");
  const hud = document.createElement("div");
  hud.style.cssText =
    "position:fixed;left:50%;top:9%;transform:translateX(-50%);pointer-events:none;z-index:2147483640;text-align:center;color:white;background:#091621e6;padding:8px 18px;font:bold 16px system-ui;border-bottom:2px solid #65efdb";
  const radar = document.createElement("canvas");
  radar.width = 190;
  radar.height = 190;
  radar.style.cssText =
    "position:fixed;left:20px;top:24%;pointer-events:none;z-index:2147483640;border-radius:50%";
  const g = radar.getContext("2d");
  let last = 0;
  channel.onmessage = ({ data }) => {
    if (data.ready) {
      channel.postMessage({ level: select.value });
      return;
    }
    if (!data.units) return;
    last = Date.now();
    if (!hud.isConnected) document.body.append(hud, radar);
    const { state: s, units: u, goal, round, site } = data,
      p = u[0];
    const count = (i) => s.alive[i].filter(Boolean).length;
    const status =
      s.phase === "finished"
        ? s.score[0] === 13
          ? "VICTORY"
          : "DEFEAT"
        : s.phase === "ready"
          ? "Round over"
          : (s.phase === "linked"
              ? "Linked"
              : s.attackers
                ? "Defend"
                : "Attack") +
            " " +
            (site ? "B" : "A") +
            " · " +
            Math.ceil(s.seconds) +
            "s";
    hud.textContent =
      s.score.join(" — ") +
      "    |    " +
      status +
      "    |    " +
      count(0) +
      " vs " +
      count(1) +
      "    |    " +
      (p.hp ? p.hp + " HP" : "OUT · Waiting for next round");
    if (s.phase === "finished")
      hud.textContent =
        status + " · " + s.score.join(" — ") + " · Esc to leave or restart";
    hud.style.borderColor = data.hit ? "#ff6469" : "#65efdb";
    if (p.progress && s.phase !== "finished")
      hud.textContent += " · " + p.progress.toFixed(1) + "s";
    g.fillStyle = "#071525ef";
    g.fillRect(0, 0, 190, 190);
    const dot = (v, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(
        95 + (v.x - goal.x) * 2.8,
        95 + (v.z - goal.z - 21) * 2.8,
        r,
        0,
        Math.PI * 2,
      );
      g.fill();
    };
    dot(goal, 10, "#ffc156");
    g.strokeStyle = "white";
    g.beginPath();
    const px = 95 + (p.x - goal.x) * 2.8,
      pz = 95 + (p.z - goal.z - 21) * 2.8;
    g.moveTo(px, pz);
    g.lineTo(px - 14 * Math.sin(data.yaw), pz - 14 * Math.cos(data.yaw));
    g.stroke();
    u.forEach((v, i) => {
      if (v.hp) dot(v, i ? 4 : 6, i >= 5 ? "#ff6469" : i ? "#62eedc" : "white");
    });
  };
  function use(held) {
    channel.postMessage({ held });
  }
  addEventListener("keydown", (e) => {
    if (e.code === "KeyF" && !e.repeat) use(true);
  });
  addEventListener("keyup", (e) => {
    if (e.code === "KeyF") use(false);
  });
  addEventListener("blur", () => use(false));
  setInterval(() => {
    if (Date.now() - last > 1500) {
      hud.remove();
      radar.remove();
    }
  }, 500);
  const launch = panel.querySelector("[data-start]");
  launch.onclick = async () => {
    panel.close();
    document.querySelector(".hall-tab")?.click();
    for (let n = 0; n < 60; n++) {
      const card = document.querySelector(
        '[data-role="workshop-card"][data-share-code="f155000000000005"]',
      );
      card?.scrollIntoView({ block: "center" });
      const go = card?.querySelector(".al-wk-split-go,.al-wk-go");
      if (go) {
        go.click();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    panel.querySelector("strong").textContent =
      "Match unavailable · Open Training and retry";
    panel.showModal();
  };

  function sync() {
    if (
      document.querySelector(".hall-topnav") &&
      !document.querySelector(".al-aimlab-root") &&
      !document.pointerLockElement
    ) {
      if (!button.isConnected) document.body.append(button, panel);
    } else if (button.isConnected) {
      panel.close();
      panel.remove();
      button.remove();
    }
  }
  sync();
  setInterval(sync, 500);
})();
