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
  button.textContent = "5v5 · Preview";
  button.style.cssText =
    "position:fixed;left:22px;bottom:54px;background:#95fbe3;color:#132536;padding:10px 18px;border:0;cursor:pointer;z-index:99999";
  panel.style.cssText =
    "margin:auto;padding:28px;background:#112235;color:white;border:1px solid #587483;font:16px system-ui;max-width:380px";
  panel.innerHTML =
    '<form method="dialog"><strong>Bind · 5v5 setup</strong><p>You + 4 allies vs 5 opponents. First to 13. Switch sides after round 12.</p><label>Opponent difficulty <select style="color:black;background:white"><option>Easy</option><option selected>Normal</option><option>Hard</option></select></label><p>Preview only. Map and bot controls are pending.</p><button style="color:white;background:#345269;padding:8px">Close</button></form>';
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
