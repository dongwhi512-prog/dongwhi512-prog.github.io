
import express from "express";
import http from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHARACTERS } from "./public/game-data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true, game: "10반 짐승들 온라인" }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const PORT = Number(process.env.PORT || 2567);
const rooms = new Map();
const MAX_PLAYERS = 7;
const MIN_PLAYERS = 2;

const byChar = new Map(CHARACTERS.map(c => [c.id, c]));
const clone = x => structuredClone(x);
const cleanText = (s, n = 12) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const shuffle = a => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  return [...bytes].map(b => chars[b % chars.length]).join("");
}
function send(ws, type, data = {}) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type, ...data }));
}
function addLog(room, text) {
  room.log.push(text);
  if (room.log.length > 45) room.log.shift();
}
function alive(room) {
  return room.players.filter(p => p.hp > 0);
}
function findPlayer(room, id) {
  return room.players.find(p => p.id === id);
}
function createDeck(character) {
  return shuffle(character.cards.map(([id, name, type, icon, desc, effect]) => ({
    id, name, type, icon, desc, ...clone(effect), instanceId: randomUUID()
  })));
}
function drawCards(room, player, count = 1) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (player.deck.length === 0 && room.discard.length) {
      player.deck = shuffle(room.discard.splice(0));
      addLog(room, "버린 카드 더미를 섞어 새 덱을 만들었습니다.");
    }
    if (!player.deck.length) break;
    player.hand.push(player.deck.pop());
    drawn++;
  }
  return drawn;
}
function cardMeta(card) {
  return {
    id: card.id,
    name: card.name,
    type: card.type,
    icon: card.icon,
    desc: card.desc
  };
}
function setShowcase(room, showcase) {
  room.showcase = {
    seq: (room.showcase?.seq || 0) + 1,
    createdAt: Date.now(),
    ...showcase
  };
}
function publicPlayer(room, p) {
  const c = byChar.get(p.characterId);
  return {
    id: p.id,
    nickname: p.nickname,
    characterId: p.characterId,
    characterName: c?.name || "미선택",
    element: c?.element || "",
    portrait: p.awakened && c?.awakenedPortrait ? c.awakenedPortrait : c?.portrait,
    hp: p.hp,
    maxHp: p.maxHp,
    shield: p.shield,
    handCount: p.hand.length,
    alive: p.hp > 0,
    host: p.id === room.hostId,
    awakened: p.awakened,
    status: {
      burn: p.status.burn ? clone(p.status.burn) : null,
      weak: p.status.weak,
      hidden: p.status.hiddenActive,
      attackBuff: p.status.attackBuff,
      regen: p.status.regen,
      plantTurns: p.status.plantTurns,
      confused: p.status.confused,
      skipTurns: p.status.skipTurns
    }
  };
}
function publicState(room, forPlayer) {
  const pending = room.pending ? {
    attackerId: room.pending.attackerId,
    attackerName: findPlayer(room, room.pending.attackerId)?.nickname || "퇴장한 플레이어",
    cardName: room.pending.card.name,
    cardIcon: room.pending.card.icon,
    cardDesc: room.pending.card.desc,
    cardType: room.pending.card.type,
    damage: room.pending.damage || 0,
    pierce: room.pending.card.pierce || 0,
    isAoE: room.pending.isAoE,
    currentTargetId: room.pending.targets[room.pending.index],
    targetName: findPlayer(room, room.pending.targets[room.pending.index])?.nickname || "",
    remaining: room.pending.targets.length - room.pending.index
  } : null;

  return {
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    players: room.players.map(p => publicPlayer(room, p)),
    currentTurnId: room.currentTurnId,
    round: room.round,
    pending,
    showcase: room.showcase || null,
    log: room.log.slice(-15),
    discardCount: room.discard.length,
    deckCount: findPlayer(room, forPlayer)?.deck.length || 0,
    winnerId: room.winnerId || null,
    winnerName: room.winnerId ? findPlayer(room, room.winnerId)?.nickname : null
  };
}
function broadcast(room) {
  for (const p of room.players) {
    send(p.ws, "state", {
      state: publicState(room, p.id),
      hand: p.hand.map(({ instanceId, ...c }) => c),
      myId: p.id
    });
  }
}
function checkWinner(room) {
  const survivors = alive(room);
  if (survivors.length <= 1) {
    room.phase = "finished";
    room.winnerId = survivors[0]?.id || null;
    addLog(room, survivors.length ? `${survivors[0].nickname} 승리!` : "무승부!");
    broadcast(room);
    return true;
  }
  return false;
}
function hurt(room, target, amount, { pierce = 0, source = "공격" } = {}) {
  const hpBefore = target.hp;
  const shieldBefore = target.shield;
  let dmg = Math.max(0, Math.floor(amount || 0));
  const bypass = Math.min(target.shield, pierce);
  target.shield -= bypass;
  const absorbed = Math.min(target.shield, dmg);
  target.shield -= absorbed;
  dmg -= absorbed;
  target.hp = Math.max(0, target.hp - dmg);
  addLog(
    room,
    `${target.nickname}: ${source}으로 ${dmg} 피해${absorbed ? ` (보호막 ${absorbed} 흡수)` : ""}${bypass ? ` (관통 ${bypass})` : ""}.`
  );
  if (target.hp === 0) addLog(room, `${target.nickname} 탈락!`);
  return {
    hpDamage: dmg,
    shieldAbsorbed: absorbed,
    shieldBypassed: bypass,
    hpBefore,
    hpAfter: target.hp,
    shieldBefore,
    shieldAfter: target.shield
  };
}
function applyBurn(target, damage, turns) {
  if (!damage || !turns) return false;
  target.status.burn = { damage, turns };
  return true;
}
function collectStatuses(target, card, { isDefense = false, isAvoided = false, isMissed = false } = {}) {
  const list = [];
  if (isMissed) list.push("빗나감");
  if (isAvoided) list.push("회피 성공");
  if (!isAvoided && !isMissed) {
    if (!isDefense && card.burn) list.push(`화상 (${card.burn}피해 · ${card.burnTurns || 1}턴)`);
    if (!isDefense && card.weaken) list.push(`약화 (${card.weaken})`);
    if (!isDefense && card.confuse) list.push("혼란");
    if (!isDefense && card.skipTurns) list.push(`턴 스킵 (${card.skipTurns}턴)`);
    if (!isDefense && card.steal) list.push("손패 탈취");
    if (!isDefense && card.stealShield) list.push("보호막 탈취");
    if (isDefense && card.attackerWeaken) list.push("공격자 약화");
    if (isDefense && card.attackerBurn) list.push(`공격자 화상 (${card.attackerBurn}피해)`);
  }
  return list;
}
function applyCardEffect(room, source, target, card, { allowDamage = true, damageOverride = null } = {}) {
  if (!target) return null;
  const hpBefore = target.hp;
  let totalHpDamage = 0;
  let totalShieldAbsorbed = 0;

  if (allowDamage) {
    const rawDamage = damageOverride !== null ? damageOverride : (card.damage || 0);
    if (rawDamage > 0 || card.pierce > 0) {
      let damage = rawDamage;
      if (damageOverride === null) {
        if (card.bonusIfHidden && source.status.hiddenActive) damage += card.bonusIfHidden;
        if (card.bonusIfPlant && source.status.plantTurns > 0) damage += card.bonusIfPlant;
        if (source.status.attackBuffTurns > 0) damage += source.status.attackBuff;
        if (source.status.weak > 0) {
          damage = Math.max(0, damage - 2);
          source.status.weak = 0;
        }
      }
      const res = hurt(room, target, damage, { pierce: card.pierce || 0, source: card.name });
      totalHpDamage += res.hpDamage;
      totalShieldAbsorbed += res.shieldAbsorbed;
    }
  }

  if (allowDamage || card.damage === 0) {
    if (card.burn) {
      const burnBonus = source.status.burnBonusTurns > 0 ? 2 : 0;
      applyBurn(target, card.burn + burnBonus, card.burnTurns || 1);
    }
    if (card.weaken) target.status.weak = Math.max(target.status.weak, card.weaken);
  }

  if (card.steal > 0 && target.hand.length) {
    const index = Math.floor(Math.random() * target.hand.length);
    const [stolen] = target.hand.splice(index, 1);
    source.hand.push(stolen);
    addLog(room, `${source.nickname}님이 ${target.nickname}의 카드 1장을 훔쳤습니다.`);
  }
  if (card.skipTurns) target.status.skipTurns = Math.max(target.status.skipTurns, card.skipTurns);
  if (card.confuse) target.status.confused = Math.max(target.status.confused, card.confuse);
  if (card.stealShield) {
    const amount = Math.min(card.stealShield, target.shield);
    target.shield -= amount;
    source.shield += amount;
    addLog(room, `${source.nickname}님이 보호막 ${amount}을 빼앗았습니다.`);
  }

  return {
    targetId: target.id,
    targetName: target.nickname,
    hpBefore,
    hpAfter: target.hp,
    damage: totalHpDamage,
    heal: 0,
    shieldAbsorbed: totalShieldAbsorbed,
    defenseResult: "적용",
    statuses: collectStatuses(target, card)
  };
}
function applySelfEffects(room, p, card) {
  const hpBefore = p.hp;
  let healed = 0;
  const statuses = [];

  if (card.special === "awaken") {
    p.awakened = true;
    statuses.push("각성");
    addLog(room, `${p.nickname}님이 안경을 벗고 각성했습니다!`);
  }
  let buff = card.attackBuff || 0;
  if (card.special === "lowHpBuff" && p.hp > 15) buff = 1;
  if (card.special === "lastRider" && p.hp > 15) buff = 3;
  p.status.attackBuff += buff;
  if (buff) {
    p.status.attackBuffTurns = Math.max(p.status.attackBuffTurns, (card.buffTurns || 0) + 1);
    statuses.push(`공격력 +${buff}`);
  }
  if (card.special === "burnMaster") {
    p.status.burnBonusTurns = (card.buffTurns || 2) + 1;
    statuses.push("화상 피해 +2");
  }
  if (card.heal) {
    healed = Math.min(card.heal, p.maxHp - p.hp);
    p.hp += healed;
    addLog(room, `${p.nickname}님 체력 ${healed} 회복!`);
  }
  if (card.shield) {
    p.shield += card.shield;
    statuses.push(`보호막 +${card.shield}`);
    addLog(room, `${p.nickname}님 보호막 ${card.shield} 획득!`);
  }
  if (card.regen) {
    p.status.regen = card.regen;
    p.status.regenTurns = card.regenTurns || 1;
    statuses.push(`지속 회복 ${card.regen}`);
  }
  if (card.plantTurns) {
    p.status.plantTurns = card.plantTurns;
    statuses.push(`거대 식물 (${card.plantTurns}턴)`);
    addLog(room, "거대 식물이 전장에 소환되었습니다.");
  }
  if (card.hiddenTurns) {
    p.status.hiddenActive = true;
    p.status.hiddenOwnerTurn = true;
    statuses.push("은신 적용");
    addLog(room, `${p.nickname}님이 은신했습니다.`);
  }
  if (card.cleanse) {
    p.status.burn = null;
    p.status.weak = 0;
    statuses.push("상태 이상 해제");
    addLog(room, `${p.nickname}님의 상태 이상이 해제되었습니다.`);
  }
  if (card.draw) {
    const drawn = drawCards(room, p, card.draw);
    statuses.push(`카드 ${drawn}장 획득`);
  }
  if (card.special === "lowHpBuff") addLog(room, "최애를 위한 힘이 발동했습니다.");
  if (card.special === "lastRider") addLog(room, "최후의 라이더가 발동했습니다.");

  return {
    targetId: p.id,
    targetName: p.nickname,
    hpBefore,
    hpAfter: p.hp,
    damage: 0,
    heal: healed,
    defenseResult: "자가 효과",
    statuses
  };
}
function releaseStealthIfNeeded(room, p) {
  if (!p.status.hiddenActive) return false;
  // 서준의 다음 턴이 시작될 때 은신 해제
  if (p.status.hiddenOwnerTurn) {
    p.status.hiddenOwnerTurn = false;
    return false;
  }
  p.status.hiddenActive = false;
  p.status.hiddenTurns = 0;
  addLog(room, `✦ ${p.nickname}님의 은신이 해제되었습니다!`);
  setShowcase(room, {
    kind: "stealthExpired",
    actorId: p.id,
    actorName: p.nickname,
    card: {
      id: "stealth_expired",
      name: "은신 해제",
      type: "special",
      icon: "🌫️",
      desc: "서준의 다음 턴이 시작되어 은신이 해제되었습니다."
    },
    isAoE: false,
    targets: [
      {
        targetId: p.id,
        targetName: p.nickname,
        hpBefore: p.hp,
        hpAfter: p.hp,
        damage: 0,
        heal: 0,
        defenseResult: "은신 해제",
        statuses: ["은신 해제 · 피격 가능"]
      }
    ]
  });
  return true;
}
function beginTurn(room, initial = false) {
  let attempts = 0;
  while (attempts++ < room.players.length + 1) {
    const p = findPlayer(room, room.currentTurnId);
    if (!p || p.hp <= 0) {
      advanceIndex(room);
      continue;
    }
    if (!initial) {
      releaseStealthIfNeeded(room, p);

      if (p.status.burn) {
        const burn = p.status.burn;
        hurt(room, p, burn.damage, { source: "지속 피해" });
        burn.turns--;
        if (burn.turns <= 0) p.status.burn = null;
        if (p.status.burnBonusTurns > 0) p.status.burnBonusTurns--;
      }
      if (p.status.regenTurns > 0) {
        const healed = Math.min(p.status.regen, p.maxHp - p.hp);
        p.hp += healed;
        p.status.regenTurns--;
        addLog(room, `${p.nickname}님이 지속 회복 ${healed}을(를) 얻었습니다.`);
      }
      if (p.status.plantTurns > 0) {
        const foes = alive(room).filter(x => x.id !== p.id && !x.status.hiddenActive);
        if (foes.length) {
          const victim = foes[Math.floor(Math.random() * foes.length)];
          hurt(room, victim, 2, { source: "거대 식물" });
        }
        p.status.plantTurns--;
      }
      if (p.status.attackBuffTurns > 0) {
        p.status.attackBuffTurns--;
        if (p.status.attackBuffTurns === 0) p.status.attackBuff = 0;
      }
      if (p.status.burnBonusTurns > 0) p.status.burnBonusTurns--;
      if (checkWinner(room)) return;
      if (p.hp <= 0) {
        advanceIndex(room);
        continue;
      }
      if (p.status.skipTurns > 0) {
        p.status.skipTurns--;
        addLog(room, `${p.nickname}님의 턴이 효과로 건너뛰어졌습니다.`);
        advanceIndex(room);
        continue;
      }
      drawCards(room, p, 1);
    }
    return;
  }
  checkWinner(room);
}
function advanceIndex(room) {
  room.turnIndex = (room.turnIndex + 1) % room.players.length;
  if (room.turnIndex === 0) room.round++;
  room.currentTurnId = room.players[room.turnIndex]?.id || null;
}
function advanceTurn(room) {
  if (checkWinner(room)) return;
  advanceIndex(room);
  beginTurn(room, false);
  broadcast(room);
}
function discardCard(room, card) {
  room.discard.push(card);
}
function finishAction(room, source, card) {
  discardCard(room, card);
  const results = room.pending?.results || [];
  const isAoE = Boolean(room.pending?.isAoE);
  room.pending = null;
  if (source && results.length) {
    setShowcase(room, {
      kind: "cardUsed",
      actorId: source.id,
      actorName: source.nickname,
      card: cardMeta(card),
      isAoE,
      targets: results
    });
  }
  if (source && source.hp > 0 && checkWinner(room)) return;
  advanceTurn(room);
}
function resolveTarget(room) {
  if (!room.pending) return;
  const pending = room.pending;
  const source = findPlayer(room, pending.attackerId);
  while (pending.index < pending.targets.length) {
    const target = findPlayer(room, pending.targets[pending.index]);
    if (target && target.hp > 0) {
      if (pending.card.missChance && Math.random() < pending.card.missChance) {
        addLog(room, `${pending.card.name}이(가) ${target.nickname}에게 빗나갔습니다.`);
        pending.results.push({
          targetId: target.id,
          targetName: target.nickname,
          hpBefore: target.hp,
          hpAfter: target.hp,
          damage: 0,
          heal: 0,
          defenseResult: "빗나감",
          statuses: ["빗나감"]
        });
        pending.index++;
        continue;
      }
      return;
    }
    pending.index++;
  }
  finishAction(room, source, pending.card);
}
function resolveHit(room, defender, defenseCard = null) {
  const pending = room.pending;
  const source = findPlayer(room, pending.attackerId);
  const card = pending.card;
  if (!source) {
    room.pending = null;
    advanceTurn(room);
    return;
  }

  const hpBefore = defender.hp;
  let avoided = false;
  let block = 0;
  let counter = 0;
  let healed = 0;
  let defenseResult = defenseCard ? "방어 시도" : "미방어";
  const extraStatuses = [];

  if (defenseCard) {
    if (defenseCard.dodgeChance && Math.random() < defenseCard.dodgeChance) avoided = true;
    block = defenseCard.block || 0;
    if (defenseCard.special === "lowHpBlock") {
      block = defender.hp <= defender.maxHp / 2 ? 10 : 5;
    }
    counter = defenseCard.counter || 0;
    if (defenseCard.heal) {
      healed = Math.min(defenseCard.heal, defender.maxHp - defender.hp);
      defender.hp += healed;
      addLog(room, `${defender.nickname}님이 방어 중 체력 ${healed} 회복!`);
    }
    if (defenseCard.shield) {
      defender.shield += defenseCard.shield;
      extraStatuses.push(`보호막 +${defenseCard.shield}`);
    }
    if (defenseCard.attackerWeaken) {
      source.status.weak = Math.max(source.status.weak, defenseCard.attackerWeaken);
      extraStatuses.push("공격자 약화");
    }
    if (defenseCard.attackerBurn) {
      applyBurn(source, defenseCard.attackerBurn, defenseCard.attackerBurnTurns || 1);
      extraStatuses.push(`공격자 화상 (${defenseCard.attackerBurn})`);
    }
    if (defenseCard.draw) {
      const drawn = drawCards(room, defender, defenseCard.draw);
      extraStatuses.push(`카드 ${drawn}장 획득`);
    }
    discardCard(room, defenseCard);
    addLog(room, `${defender.nickname}님이 ${defenseCard.name} 사용!`);
  } else {
    addLog(room, `${defender.nickname}님이 방어하지 않았습니다.`);
  }

  let actualDamage = 0;
  if (avoided) {
    defenseResult = defenseCard ? `${defenseCard.name} (회피 성공)` : "회피 성공";
    addLog(room, "공격을 완전히 회피했습니다!");
  } else {
    let damage = pending.damage || 0;
    const blockedAmount = Math.min(damage, block);
    damage = Math.max(0, damage - block);
    const hurtRes = hurt(room, defender, damage, { pierce: card.pierce || 0, source: card.name });
    actualDamage = hurtRes.hpDamage;

    if (defenseCard) {
      if (actualDamage === 0 && blockedAmount > 0) {
        defenseResult = `${defenseCard.name} (완전 방어)`;
      } else if (blockedAmount > 0 || hurtRes.shieldAbsorbed > 0) {
        defenseResult = `${defenseCard.name} (부분 방어)`;
      } else {
        defenseResult = `${defenseCard.name} (방어 실패)`;
      }
    } else {
      defenseResult = "방어 없음";
    }

    if (actualDamage > 0 || card.damage === 0) {
      if (card.burn) {
        const burnBonus = source.status.burnBonusTurns > 0 ? 2 : 0;
        const bDmg = card.burn + burnBonus;
        applyBurn(defender, bDmg, card.burnTurns || 1);
        extraStatuses.push(`화상 (${bDmg}피해 · ${card.burnTurns || 1}턴)`);
      }
      if (card.weaken) {
        defender.status.weak = Math.max(defender.status.weak, card.weaken);
        extraStatuses.push(`약화 (${card.weaken})`);
      }
      if (card.steal > 0 && defender.hand.length) {
        const idx = Math.floor(Math.random() * defender.hand.length);
        source.hand.push(defender.hand.splice(idx, 1)[0]);
        extraStatuses.push("손패 탈취");
        addLog(room, `${source.nickname}님이 카드 1장을 훔쳤습니다.`);
      }
      if (card.skipTurns) {
        defender.status.skipTurns = Math.max(defender.status.skipTurns, card.skipTurns);
        extraStatuses.push(`턴 스킵 (${card.skipTurns}턴)`);
      }
      if (card.confuse) {
        defender.status.confused = Math.max(defender.status.confused, card.confuse);
        extraStatuses.push("혼란");
      }
    }
  }

  if (counter && source.hp > 0) {
    hurt(room, source, counter, { source: "반격" });
    extraStatuses.push(`반격 ${counter} 피해`);
  }

  pending.results.push({
    targetId: defender.id,
    targetName: defender.nickname,
    defenseCardName: defenseCard?.name || null,
    hpBefore,
    hpAfter: defender.hp,
    damage: actualDamage,
    heal: healed,
    defenseResult,
    statuses: extraStatuses
  });

  pending.index++;
  if (checkWinner(room)) return;
  resolveTarget(room);
}
function playCard(room, player, msg) {
  if (room.phase !== "playing" || room.pending || room.currentTurnId !== player.id)
    return send(player.ws, "error", { message: "지금은 카드를 사용할 수 없습니다." });
  const index = Number(msg.cardIndex);
  if (!Number.isInteger(index) || index < 0 || index >= player.hand.length)
    return send(player.ws, "error", { message: "선택한 카드를 찾을 수 없습니다." });
  const card = player.hand[index];
  if (card.type === "defense")
    return send(player.ws, "error", { message: "방어 카드는 공격받을 때 사용할 수 있습니다." });
  if (card.requiresAwakened && !player.awakened)
    return send(player.ws, "error", { message: "동휘가 안경을 해제한 뒤 사용할 수 있습니다." });

  const isAoE = card.target === "all";
  let targetIds = [];
  if (card.target === "enemy" || (card.type === "attack" && !isAoE)) {
    const target = findPlayer(room, msg.targetId);
    if (!target || target.id === player.id || target.hp <= 0)
      return send(player.ws, "error", { message: "공격 대상을 선택해 주세요." });
    if (target.status.hiddenActive)
      return send(player.ws, "error", { message: "상대가 은신 중이라 대상으로 지정할 수 없습니다." });
    targetIds = [target.id];
  } else if (isAoE) {
    targetIds = alive(room).filter(p => p.id !== player.id && !p.status.hiddenActive).map(p => p.id);
  }

  if (player.status.confused > 0 && targetIds.length === 1) {
    const candidates = alive(room).filter(p => p.id !== player.id && !p.status.hiddenActive);
    if (candidates.length) {
      targetIds = [candidates[Math.floor(Math.random() * candidates.length)].id];
    }
    player.status.confused = 0;
    addLog(room, `${player.nickname}님이 혼란 상태라 공격 대상이 바뀌었습니다.`);
  }

  player.hand.splice(index, 1);

  if (card.target === "self") {
    const selfRes = applySelfEffects(room, player, card);
    discardCard(room, card);
    addLog(room, `${player.nickname}님이 ${card.name} 사용!`);
    if (card.damage > 0) {
      const hurtRes = hurt(room, player, card.damage, { source: card.name });
      selfRes.damage += hurtRes.hpDamage;
      selfRes.hpAfter = player.hp;
      selfRes.statuses.push(`${card.damage} 자해`);
    }
    setShowcase(room, {
      kind: "cardUsed",
      actorId: player.id,
      actorName: player.nickname,
      card: cardMeta(card),
      isAoE: false,
      targets: [selfRes]
    });
    advanceTurn(room);
    return;
  }

  if (isAoE && card.damage === 0 && !card.burn && !card.weaken) {
    addLog(room, `${player.nickname}님이 ${card.name} 사용!`);
    discardCard(room, card);
    setShowcase(room, {
      kind: "cardUsed",
      actorId: player.id,
      actorName: player.nickname,
      card: cardMeta(card),
      isAoE: true,
      targets: []
    });
    advanceTurn(room);
    return;
  }

  if ((card.damage || 0) === 0 && (card.burn || 0) === 0 && (card.weaken || 0) === 0 && (card.steal || 0) === 0 && (card.skipTurns || 0) === 0 && (card.stealShield || 0) === 0) {
    const target = card.target === "enemy" ? findPlayer(room, targetIds[0]) : null;
    const effRes = target ? applyCardEffect(room, player, target, card, { allowDamage: false }) : null;
    addLog(room, `${player.nickname}님이 ${card.name} 사용!`);
    discardCard(room, card);
    setShowcase(room, {
      kind: "cardUsed",
      actorId: player.id,
      actorName: player.nickname,
      card: cardMeta(card),
      isAoE,
      targets: effRes ? [effRes] : []
    });
    advanceTurn(room);
    return;
  }

  if (targetIds.length === 0) {
    addLog(room, `${card.name}: 공격할 대상이 없습니다.`);
    discardCard(room, card);
    setShowcase(room, {
      kind: "cardUsed",
      actorId: player.id,
      actorName: player.nickname,
      card: cardMeta(card),
      isAoE,
      targets: []
    });
    advanceTurn(room);
    return;
  }

  let attackDamage = card.damage || 0;
  if (card.bonusIfHidden && player.status.hiddenActive) attackDamage += card.bonusIfHidden;
  if (card.bonusIfPlant && player.status.plantTurns > 0) attackDamage += card.bonusIfPlant;
  if (player.status.attackBuffTurns > 0) attackDamage += player.status.attackBuff;
  if (player.status.weak > 0) {
    attackDamage = Math.max(0, attackDamage - 2);
    player.status.weak = 0;
  }

  // 방어 카드가 필요 없는 순수 상태이상/탈취 효과 카드(예: 어둠의 지배, 치명적인 매혹, 보이지 않는 손, 그림자 교환 등)는 즉시 적용
  const needsDefensePrompt = (card.damage || 0) > 0 || (card.pierce || 0) > 0;
  if (!needsDefensePrompt) {
    const results = targetIds
      .map(tid => findPlayer(room, tid))
      .filter(Boolean)
      .map(t => applyCardEffect(room, player, t, card, { allowDamage: false, damageOverride: 0 }))
      .filter(Boolean);
    addLog(room, `${player.nickname}님이 ${card.name} 사용!`);
    discardCard(room, card);
    setShowcase(room, {
      kind: "cardUsed",
      actorId: player.id,
      actorName: player.nickname,
      card: cardMeta(card),
      isAoE,
      targets: results
    });
    if (checkWinner(room)) return;
    advanceTurn(room);
    return;
  }

  room.pending = {
    attackerId: player.id,
    card,
    damage: attackDamage,
    targets: targetIds,
    index: 0,
    isAoE,
    results: []
  };
  addLog(room, `${player.nickname}님이 ${card.name} 사용!`);
  resolveTarget(room);
  broadcast(room);
}
function defend(room, player, msg) {
  const pending = room.pending;
  if (!pending || pending.targets[pending.index] !== player.id)
    return send(player.ws, "error", { message: "지금은 방어할 차례가 아닙니다." });
  let defenseCard = null;
  const index = Number(msg.cardIndex);
  if (Number.isInteger(index) && index >= 0) {
    defenseCard = player.hand[index];
    if (!defenseCard || defenseCard.type !== "defense")
      return send(player.ws, "error", { message: "사용할 수 있는 방어 카드가 아닙니다." });
    player.hand.splice(index, 1);
  }
  resolveHit(room, player, defenseCard);
  if (room.phase === "playing") broadcast(room);
}
function freshStatus() {
  return {
    burn: null,
    weak: 0,
    hiddenTurns: 0,
    hiddenActive: false,
    hiddenOwnerTurn: false,
    attackBuff: 0,
    attackBuffTurns: 0,
    regen: 0,
    regenTurns: 0,
    plantTurns: 0,
    confused: 0,
    skipTurns: 0,
    burnBonusTurns: 0
  };
}
function newPlayer(ws, nickname) {
  return {
    id: randomUUID(),
    ws,
    nickname,
    characterId: null,
    hp: 30,
    maxHp: 30,
    shield: 0,
    hand: [],
    deck: [],
    status: freshStatus(),
    awakened: false
  };
}
function roomState(code) {
  return {
    code,
    phase: "lobby",
    hostId: null,
    players: [],
    currentTurnId: null,
    turnIndex: 0,
    round: 1,
    pending: null,
    showcase: null,
    discard: [],
    log: [],
    winnerId: null
  };
}
function removePlayer(room, player) {
  const wasCurrent = room.currentTurnId === player.id;
  const wasAttacker = room.pending?.attackerId === player.id;
  const wasTarget = room.pending?.targets[room.pending.index] === player.id;
  room.players = room.players.filter(p => p.id !== player.id);
  addLog(room, `${player.nickname}님의 연결이 종료되었습니다.`);
  if (room.players.length === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === player.id) room.hostId = room.players[0].id;
  if (room.pending) {
    if (wasAttacker) {
      room.pending = null;
      if (room.phase === "playing") advanceTurn(room);
    } else if (wasTarget) {
      room.pending.index++;
      resolveTarget(room);
      if (room.phase === "playing") broadcast(room);
    }
  } else if (wasCurrent && room.phase === "playing") {
    advanceTurn(room);
  } else {
    broadcast(room);
  }
  if (room.phase === "playing") checkWinner(room);
}
function handle(ws, msg) {
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "create") {
    const nickname = cleanText(msg.nickname);
    if (!nickname) return send(ws, "error", { message: "닉네임을 입력해 주세요." });
    let code;
    do {
      code = makeCode();
    } while (rooms.has(code));
    const room = roomState(code);
    const player = newPlayer(ws, nickname);
    room.hostId = player.id;
    room.players.push(player);
    rooms.set(code, room);
    ws.roomCode = code;
    ws.playerId = player.id;
    addLog(room, `${nickname}님이 방을 만들었습니다.`);
    send(ws, "created", { code });
    broadcast(room);
    return;
  }
  if (msg.type === "join") {
    const nickname = cleanText(msg.nickname);
    const code = String(msg.code || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!nickname) return send(ws, "error", { message: "닉네임을 입력해 주세요." });
    if (!room) return send(ws, "error", { message: "초대 코드를 찾을 수 없습니다." });
    if (room.phase !== "lobby") return send(ws, "error", { message: "이미 게임이 시작된 방입니다." });
    if (room.players.length >= MAX_PLAYERS) return send(ws, "error", { message: "방이 가득 찼습니다. 최대 7명입니다." });
    if (room.players.some(p => p.nickname.toLowerCase() === nickname.toLowerCase()))
      return send(ws, "error", { message: "같은 닉네임이 이미 방에 있습니다." });
    const player = newPlayer(ws, nickname);
    room.players.push(player);
    ws.roomCode = code;
    ws.playerId = player.id;
    addLog(room, `${nickname}님이 참가했습니다.`);
    broadcast(room);
    return;
  }
  const room = rooms.get(ws.roomCode);
  const player = room?.players.find(p => p.id === ws.playerId);
  if (!room || !player) return;

  if (msg.type === "character") {
    if (room.phase !== "lobby") return;
    const character = byChar.get(String(msg.characterId || ""));
    if (!character) return send(ws, "error", { message: "캐릭터를 찾을 수 없습니다." });
    if (room.players.some(p => p.id !== player.id && p.characterId === character.id))
      return send(ws, "error", { message: "이미 다른 플레이어가 선택한 캐릭터입니다." });
    player.characterId = character.id;
    addLog(room, `${player.nickname}님이 ${character.name} 선택!`);
    broadcast(room);
    return;
  }
  if (msg.type === "start") {
    if (player.id !== room.hostId) return send(ws, "error", { message: "방장만 게임을 시작할 수 있습니다." });
    if (room.players.length < MIN_PLAYERS) return send(ws, "error", { message: "최소 2명이 필요합니다." });
    if (room.players.some(p => !p.characterId)) return send(ws, "error", { message: "모든 플레이어가 캐릭터를 선택해야 합니다." });
    room.phase = "playing";
    room.round = 1;
    room.turnIndex = 0;
    room.currentTurnId = room.players[0].id;
    room.discard = [];
    room.showcase = null;
    room.players.forEach(p => {
      p.hp = 30;
      p.shield = 0;
      p.awakened = false;
      p.status = freshStatus();
      p.deck = createDeck(byChar.get(p.characterId));
      p.hand = [];
      drawCards(room, p, 5);
    });
    addLog(room, `전투 시작! ${room.players.length}명이 참가했습니다.`);
    broadcast(room);
    return;
  }
  if (msg.type === "playCard") return playCard(room, player, msg);
  if (msg.type === "defend") return defend(room, player, msg);
  if (msg.type === "endTurn") {
    if (room.phase !== "playing" || room.pending || room.currentTurnId !== player.id)
      return send(ws, "error", { message: "지금은 턴을 종료할 수 없습니다." });
    addLog(room, `${player.nickname}님이 턴을 종료했습니다.`);
    advanceTurn(room);
    return;
  }
}
wss.on("connection", ws => {
  ws.on("message", raw => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    try {
      handle(ws, msg);
    } catch (err) {
      console.error("message error", err);
      send(ws, "error", { message: "게임 처리 중 오류가 발생했습니다." });
    }
  });
  ws.on("close", () => {
    const room = rooms.get(ws.roomCode);
    const player = room?.players.find(p => p.id === ws.playerId);
    if (room && player) removePlayer(room, player);
  });
});
server.listen(PORT, "0.0.0.0", () => console.log(`10반 짐승들 온라인 실행 중: ${PORT}`));
