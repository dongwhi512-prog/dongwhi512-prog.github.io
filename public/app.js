import { CHARACTERS, CARD_TYPES } from "./game-data.js";

const $ = id => document.getElementById(id);
const ui = {
  connect: $("connectScreen"), lobby: $("lobbyScreen"), battle: $("battleScreen"),
  nickname: $("nickname"), server: $("serverAddress"), joinArea: $("joinArea"),
  message: $("connectMessage"), lobbyMessage: $("lobbyMessage"), roster: $("lobbyRoster"),
  charGrid: $("characterGrid"), invite: $("inviteCode"), count: $("playerCount"),
  start: $("startGame"), copy: $("copyCode"), battleGrid: $("boardGrid"),
  hand: $("handCards"), self: $("selfProfile"), target: $("targetSelect"),
  play: $("playCard"), end: $("endTurn"), hint: $("actionHint"),
  defenseModal: $("defenseModal"), defenseOptions: $("defenseOptions"),
  showcase: $("combatShowcase"),
  toast: $("toast"), connection: $("connectionLabel")
};

let socket = null, myId = null, gameState = null, hand = [], selectedIndex = -1, toastTimer = null;
let lastShowcaseSeq = 0, showcaseTimer = null, activeShowcase = null;
let prevHiddenMap = new Map();

function defaultServer() {
  if (location.protocol === "http:" || location.protocol === "https:")
    return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
  return "ws://localhost:2567";
}
ui.server.value = defaultServer();

function toast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.add("hidden"), 2600);
}
function setMessage(message) {
  ui.message.textContent = message;
}
function send(type, data = {}) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...data }));
  else toast("서버 연결이 끊어졌습니다.");
}
function showScreen(screen) {
  ui.connect.classList.toggle("hidden", screen !== "connect");
  ui.lobby.classList.toggle("hidden", screen !== "lobby");
  ui.battle.classList.toggle("hidden", screen !== "battle");
}
function connectAndSend(type, payload) {
  const nickname = ui.nickname.value.trim().slice(0, 12);
  if (!nickname) {
    setMessage("닉네임을 먼저 입력해 주세요.");
    ui.nickname.focus();
    return;
  }
  let url = ui.server.value.trim();
  if (!url) {
    setMessage("서버 주소가 비어 있습니다.");
    return;
  }
  try {
    socket = new WebSocket(url);
  } catch {
    setMessage("서버 주소를 확인해 주세요.");
    return;
  }
  setMessage("서버에 연결하는 중...");
  socket.onopen = () => {
    ui.connection.textContent = "서버 연결됨";
    ui.connection.previousElementSibling?.classList.add("connected");
    socket.send(JSON.stringify({ type, ...payload, nickname }));
    setMessage("연결되었습니다.");
  };
  socket.onmessage = event => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.type === "created") {
      ui.invite.textContent = msg.code;
      toast("방이 만들어졌습니다!");
    }
    if (msg.type === "error") {
      toast(msg.message);
      setMessage(msg.message);
      return;
    }
    if (msg.type === "state") {
      gameState = msg.state;
      hand = msg.hand || [];
      myId = msg.myId;
      handleStateEffects(gameState);
      render();
    }
  };
  socket.onerror = () => {
    setMessage("서버에 연결할 수 없습니다. 서버가 배포되어 실행 중인지 확인해 주세요.");
    ui.connection.textContent = "연결 실패";
  };
  socket.onclose = () => {
    ui.connection.textContent = "서버 연결 끊김";
    ui.connection.previousElementSibling?.classList.remove("connected");
    if (gameState) {
      showScreen("connect");
      setMessage("서버와 연결이 끊어졌습니다. 다시 접속해 주세요.");
    }
  };
}

function handleStateEffects(state) {
  if (!state || state.phase !== "playing") {
    activeShowcase = null;
    prevHiddenMap.clear();
    return;
  }

  for (const p of state.players) {
    const wasHidden = prevHiddenMap.get(p.id) || false;
    const isHidden = Boolean(p.status?.hidden);
    if (wasHidden && !isHidden && p.alive) {
      toast(`✦ ${p.nickname}님의 은신이 해제되었습니다!`);
    }
    prevHiddenMap.set(p.id, isHidden);
  }

  if (state.showcase && state.showcase.seq > lastShowcaseSeq) {
    lastShowcaseSeq = state.showcase.seq;
    activeShowcase = state.showcase;
    clearTimeout(showcaseTimer);
    const duration = state.showcase.kind === "stealthExpired" ? 2800 : 3800;
    showcaseTimer = setTimeout(() => {
      activeShowcase = null;
      renderBattle();
    }, duration);
  }
}

$("createRoom").onclick = () => connectAndSend("create", {});
$("toggleJoin").onclick = () => ui.joinArea.classList.toggle("hidden");
$("joinRoom").onclick = () => {
  const code = $("roomCode").value.trim().toUpperCase();
  if (code.length !== 6) {
    setMessage("초대 코드는 6자리입니다.");
    return;
  }
  connectAndSend("join", { code });
};
$("roomCode").addEventListener("input", e => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
});
$("copyCode").onclick = async () => {
  const code = ui.invite.textContent;
  try {
    await navigator.clipboard.writeText(code);
    toast("초대 코드를 복사했습니다.");
  } catch {
    toast("초대 코드: " + code);
  }
};
$("leaveRoom").onclick = () => {
  socket?.close();
  socket = null;
  gameState = null;
  showScreen("connect");
};
$("exitGame").onclick = () => {
  if (confirm("게임 연결을 종료할까요?")) {
    socket?.close();
    socket = null;
    gameState = null;
    showScreen("connect");
  }
};
$("startGame").onclick = () => send("start");
$("endTurn").onclick = () => send("endTurn");
$("playCard").onclick = () => {
  if (selectedIndex < 0) return;
  const card = hand[selectedIndex];
  if (!card) return;
  if (card.type === "defense") {
    toast("방어 카드는 공격을 받을 때 사용할 수 있습니다.");
    return;
  }
  const targetId = ui.target.value || null;
  send("playCard", { cardIndex: selectedIndex, targetId });
  selectedIndex = -1;
};
$("returnLobby").onclick = () => {
  ui.defenseModal.classList.add("hidden");
  $("winnerModal").classList.add("hidden");
  socket?.close();
  socket = null;
  gameState = null;
  showScreen("connect");
};

function render() {
  if (!gameState) return;
  if (gameState.phase === "lobby") {
    showScreen("lobby");
    renderLobby();
    return;
  }
  showScreen("battle");
  renderBattle();
  if (gameState.phase === "finished") renderWinner();
}

function renderLobby() {
  ui.invite.textContent = gameState.code;
  ui.count.textContent = gameState.players.length;
  ui.roster.innerHTML = gameState.players.map(p => {
    const c = CHARACTERS.find(x => x.id === p.characterId);
    return `<div class="lobby-member">
      ${c ? `<img src="${c.portrait}" alt="">` : `<div class="roster-placeholder">?</div>`}
      <div class="member-meta"><strong>${escapeHtml(p.nickname)} ${p.id === myId ? "(나)" : ""}</strong><small>${c ? `${c.name} · ${c.element} 속성` : "캐릭터 선택 중"}</small></div>
      ${p.host ? '<span class="host-mark">HOST</span>' : ""}
    </div>`;
  }).join("");
  const mine = gameState.players.find(p => p.id === myId);
  const chosen = gameState.players.filter(p => p.id !== myId && p.characterId).map(p => p.characterId);
  ui.charGrid.innerHTML = CHARACTERS.map(c => {
    const taken = chosen.includes(c.id), selected = mine?.characterId === c.id;
    return `<button class="character-choice ${selected ? "selected" : ""} ${taken ? "taken" : ""}" data-character="${c.id}" ${taken ? "disabled" : ""}>
      <img src="${c.portrait}" alt="${c.name}">
      <strong>${c.name}</strong><small>${c.element} · ${c.role}</small>
    </button>`;
  }).join("");
  ui.charGrid.querySelectorAll("[data-character]").forEach(button => {
    button.onclick = () => send("character", { characterId: button.dataset.character });
  });
  const host = mine?.host;
  const ready = gameState.players.length >= 2 && gameState.players.every(p => p.characterId);
  ui.start.disabled = !host || !ready;
  ui.start.textContent = host ? (ready ? "전투 시작" : "캐릭터 선택 및 인원 확인") : "방장이 시작할 수 있습니다";
  ui.lobbyMessage.textContent = `${gameState.players.length}/7명 참가 · 최소 2명부터 시작 가능`;
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function playerCard(p, isCurrent = false, stealthExpiredHighlight = false) {
  const c = CHARACTERS.find(x => x.id === p.characterId);
  const hp = Math.max(0, Math.min(100, p.hp / p.maxHp * 100));
  const isStealthed = Boolean(p.status?.hidden);
  const status = [];
  if (p.shield) status.push(`보호막 ${p.shield}`);
  if (p.status?.burn) status.push(`화상(${p.status.burn.damage})`);
  if (p.status?.weak) status.push("약화");
  if (isStealthed) status.push("은신 · 타겟 불가");
  if (p.status?.attackBuff) status.push(`공격+${p.status.attackBuff}`);
  if (p.awakened) status.push("각성");

  return `<div class="player-seat ${isCurrent ? "current" : ""} ${p.alive ? "" : "eliminated"} ${isStealthed ? "stealthed" : ""} ${stealthExpiredHighlight ? "stealth-revealed" : ""}">
    <div class="seat-main">
      <img class="seat-avatar" src="${p.portrait || c?.portrait || ""}" alt="">
      <div class="seat-copy"><strong>${escapeHtml(p.nickname)}${p.id === myId ? " (나)" : ""}</strong><small>${c?.name || "캐릭터"} · ${c?.element || ""}</small></div>
      <span class="hand-back-count">${p.handCount}▣</span>
    </div>
    <div class="seat-hp"><span>HP</span><b>${p.hp}/${p.maxHp}</b></div>
    <div class="hp-track"><i class="hp-fill" style="width:${hp}%"></i></div>
    <div class="seat-extra">${status.join(" · ") || "전투 준비"}</div>
  </div>`;
}

function renderShowcase(showcase) {
  if (!showcase) {
    ui.showcase.classList.add("hidden");
    ui.showcase.innerHTML = "";
    return;
  }

  const actor = gameState?.players?.find(p => p.id === showcase.actorId);
  const actorPortrait = actor?.portrait || CHARACTERS.find(c => c.id === actor?.characterId)?.portrait || "";
  const typeMeta = CARD_TYPES[showcase.card?.type] || CARD_TYPES.special;
  const isStealthReveal = showcase.kind === "stealthExpired";

  const targetSummary = showcase.isAoE
    ? `광역 (${showcase.targets.length}명 적용)`
    : showcase.targets.length
      ? showcase.targets.map(t => t.targetName).join(", ")
      : "대상 없음";

  const rowsHtml = showcase.targets.length
    ? showcase.targets.map(t => {
        const hpDelta = t.hpAfter - t.hpBefore;
        const deltaText = hpDelta < 0 ? `${hpDelta} HP` : hpDelta > 0 ? `+${hpDelta} HP` : "0 HP";
        const deltaClass = hpDelta < 0 ? "dmg" : hpDelta > 0 ? "heal" : "flat";
        const amountBadge = t.damage > 0
          ? `<span class="badge-pill badge-dmg">피해 ${t.damage}</span>`
          : t.heal > 0
            ? `<span class="badge-pill badge-heal">회복 ${t.heal}</span>`
            : `<span class="badge-pill badge-neutral">변동 없음</span>`;
        const statusText = t.statuses?.length ? t.statuses.join(" · ") : "상태 이상 없음";

        return `<div class="showcase-target-row">
          <div class="showcase-target-top">
            <strong>${escapeHtml(t.targetName)}</strong>
            <span class="showcase-hp-change ${deltaClass}">${t.hpBefore} → ${t.hpAfter} (${deltaText})</span>
          </div>
          <div class="showcase-target-meta">
            ${amountBadge}
            <span class="badge-pill badge-def">${escapeHtml(t.defenseResult || "-")}</span>
            <span class="showcase-status-note">${escapeHtml(statusText)}</span>
          </div>
        </div>`;
      }).join("")
    : `<div class="showcase-empty">적용된 대상이 없습니다.</div>`;

  ui.showcase.className = `combat-showcase card-kind-${escapeHtml(typeMeta.className)} ${isStealthReveal ? "stealth-reveal-banner" : ""}`;
  ui.showcase.innerHTML = `
    <div class="showcase-header">
      <div class="showcase-actor">
        ${actorPortrait ? `<img src="${actorPortrait}" alt="">` : ""}
        <div>
          <span class="tiny-label">${isStealthReveal ? "STEALTH ENDED" : "CARD ACTIVATED"}</span>
          <strong>${escapeHtml(showcase.actorName)}</strong>
        </div>
      </div>
      <span class="showcase-target-tag">대상: ${escapeHtml(targetSummary)}</span>
    </div>
    <div class="showcase-card-banner">
      <span class="showcase-icon">${showcase.card?.icon || "✦"}</span>
      <div class="showcase-card-copy">
        <div class="showcase-card-title">
          <strong>${escapeHtml(showcase.card?.name || "")}</strong>
          <span class="showcase-type-tag">${escapeHtml(typeMeta.label)}</span>
        </div>
        <div class="showcase-card-desc">${escapeHtml(showcase.card?.desc || "")}</div>
      </div>
    </div>
    <div class="showcase-targets">${rowsHtml}</div>
  `;
  ui.showcase.classList.remove("hidden");
}

function renderBattle() {
  const me = gameState.players.find(p => p.id === myId);
  const current = gameState.players.find(p => p.id === gameState.currentTurnId);
  $("roundLabel").textContent = `ROUND ${gameState.round}`;
  $("turnLabel").textContent = current ? (current.id === myId ? "내 턴" : `${current.nickname}의 턴`) : "대기";
  $("deckCount").textContent = gameState.deckCount;
  $("discardCount").textContent = gameState.discardCount;

  const opponents = gameState.players.filter(p => p.id !== myId);
  const slotIds = ["seat0", "seat1", "seat2", "seat3", "seat4", "seat5"];
  const revealedId = activeShowcase?.kind === "stealthExpired" ? activeShowcase.actorId : null;

  slotIds.forEach((id, i) => {
    const opp = opponents[i];
    $(id).innerHTML = opp
      ? playerCard(opp, opp.id === gameState.currentTurnId, opp.id === revealedId)
      : "";
  });

  let mobilePlayers = document.querySelector(".opponents-mobile");
  if (!mobilePlayers) {
    mobilePlayers = document.createElement("div");
    mobilePlayers.className = "opponents-mobile";
    ui.battleGrid.insertBefore(mobilePlayers, ui.battleGrid.querySelector(".center-arena"));
  }
  mobilePlayers.innerHTML = opponents
    .map(p => playerCard(p, p.id === gameState.currentTurnId, p.id === revealedId))
    .join("");

  if (me) {
    const c = CHARACTERS.find(x => x.id === me.characterId);
    const stealthBadge = me.status?.hidden ? " · 🌫️ 은신 중(타겟 불가)" : "";
    ui.self.innerHTML = `<img src="${me.portrait || c?.portrait || ""}" alt=""><div><strong>${escapeHtml(me.nickname)} ${me.awakened ? "✦" : ""}</strong><small>${c?.name || ""} · ${c?.element || ""} 속성${stealthBadge}</small><div class="self-hp">♥ ${me.hp}/${me.maxHp} HP ${me.shield ? ` · 보호막 ${me.shield}` : ""}</div></div>`;
  }

  const myTurn = gameState.currentTurnId === myId && gameState.phase === "playing" && !gameState.pending;
  const pending = gameState.pending;
  const defending = pending?.currentTargetId === myId;
  const target = gameState.players.find(p => p.id === pending?.currentTargetId);

  renderShowcase(activeShowcase);

  const hasShowcase = Boolean(activeShowcase);
  $("arenaHeadline").classList.toggle("hidden", hasShowcase);
  $("arenaSub").classList.toggle("hidden", hasShowcase);
  $("attackTrack").classList.toggle("hidden", hasShowcase || !pending);

  if (pending) {
    const pierceText = pending.pierce ? ` · 보호막 ${pending.pierce} 무시` : "";
    $("arenaHeadline").textContent = `${pending.cardIcon || "⚔"} ${pending.cardName} (${pending.damage} 데미지)`;
    $("arenaSub").textContent = `${pending.attackerName} → ${target?.nickname || pending.targetName}${pierceText} · 방어 대기`;
    $("attackFrom").textContent = pending.attackerName;
    $("attackTo").textContent = `${target?.nickname || pending.targetName} (-${pending.damage})`;
    $("lastCard").innerHTML = `<span>${pending.cardIcon || "⚔"}</span><b>${escapeHtml(pending.cardName)}</b>`;
  } else {
    $("arenaHeadline").textContent = myTurn ? "내 행동 차례" : current ? `${current.nickname}의 차례` : "전투";
    $("arenaSub").textContent = myTurn ? "손패에서 카드를 골라 사용하거나 턴을 종료하세요." : "다른 플레이어의 행동을 기다리는 중";
    $("lastCard").innerHTML = `<span>✧</span><b>10반 짐승들</b>`;
  }

  $("handCount").textContent = hand.length + "장";
  $("handCards").innerHTML = hand.map((card, index) => {
    const type = CARD_TYPES[card.type] || CARD_TYPES.special;
    const power = card.damage || card.block || card.heal || card.shield || "★";
    const disabled = card.requiresAwakened && !me?.awakened;
    return `<button class="game-card ${type.className} ${selectedIndex === index ? "selected" : ""}" data-card="${index}" ${disabled ? "disabled" : ""}>
      <div class="card-top"><span>${power}</span><span>${type.label}</span></div>
      <div class="card-icon">${card.icon || "✦"}</div>
      <div><div class="card-name">${escapeHtml(card.name)}</div><div class="card-desc">${escapeHtml(card.desc)}</div></div>
    </button>`;
  }).join("");
  ui.hand.querySelectorAll("[data-card]").forEach(btn => {
    btn.onclick = () => {
      selectedIndex = Number(btn.dataset.card);
      renderBattle();
    };
  });

  const selected = hand[selectedIndex];
  const selectTarget = selected && (selected.target === "enemy" || (selected.type === "attack" && selected.target !== "all"));
  const enemies = gameState.players.filter(p => p.id !== myId && p.alive && !p.status?.hidden);
  ui.target.innerHTML = enemies.map(p => `<option value="${p.id}">${escapeHtml(p.nickname)} · HP ${p.hp}</option>`).join("");
  ui.target.disabled = !selectTarget || !myTurn;
  ui.play.disabled = !myTurn || selectedIndex < 0 || selected?.type === "defense" || !!(selected?.requiresAwakened && !me?.awakened) || !!(selectTarget && enemies.length === 0);
  ui.end.disabled = !myTurn;
  ui.hint.textContent = defending
    ? "공격을 받았습니다. 방어 카드를 선택하세요."
    : myTurn
      ? (selected ? selected.desc : "카드를 선택해.")
      : pending
        ? `${target?.nickname || "플레이어"}의 방어를 기다리는 중`
        : "다른 플레이어의 턴입니다.";

  $("battleLog").innerHTML = gameState.log.slice().reverse().map(escapeHtml).join("<br>");
  renderDefenseModal();
}

function renderDefenseModal() {
  const pending = gameState.pending;
  const defending = pending?.currentTargetId === myId;
  if (!defending) {
    ui.defenseModal.classList.add("hidden");
    return;
  }
  const attack = gameState.players.find(p => p.id === pending.attackerId);
  const attackerName = attack?.nickname || pending.attackerName;
  const pierceNote = pending.pierce ? ` · 보호막 ${pending.pierce} 무시` : "";

  $("defenseTitle").textContent = `${pending.cardIcon || "⚔"} ${pending.cardName}`;
  $("defenseDescription").innerHTML = `
    <div class="incoming-attack-box">
      <div class="incoming-attack-meta">
        <span><strong>${escapeHtml(attackerName)}</strong>의 공격</span>
        <span class="incoming-dmg-badge">${pending.damage} 데미지${pierceNote}</span>
      </div>
      <div class="incoming-attack-desc">${escapeHtml(pending.cardDesc || "")}</div>
    </div>
    방어 카드를 선택하거나 그대로 피해를 받으세요.
  `;

  const defenses = hand.map((card, index) => ({ card, index })).filter(x => x.card.type === "defense");
  ui.defenseOptions.innerHTML = defenses.length
    ? defenses.map(x => `<button class="defense-choice" data-defense="${x.index}">${x.card.icon} ${escapeHtml(x.card.name)}<small>${escapeHtml(x.card.desc)}</small></button>`).join("")
    : '<div class="notice">사용할 수 있는 방어 카드가 없습니다.</div>';
  ui.defenseOptions.querySelectorAll("[data-defense]").forEach(btn => {
    btn.onclick = () => send("defend", { cardIndex: Number(btn.dataset.defense) });
  });
  ui.defenseModal.classList.remove("hidden");
}
$("skipDefense").onclick = () => send("defend", { cardIndex: -1 });

function renderWinner() {
  const winner = gameState.players.find(p => p.id === gameState.winnerId);
  $("winnerTitle").textContent = winner ? `${winner.nickname} 승리!` : "무승부!";
  $("winnerDescription").textContent = winner ? "마지막까지 살아남아 전투에서 승리했습니다." : "전투가 종료되었습니다.";
  $("winnerModal").classList.remove("hidden");
}
