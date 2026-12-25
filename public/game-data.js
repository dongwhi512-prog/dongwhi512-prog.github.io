export const CHARACTERS = [
  {
    id:"donghwi", name:"동휘", element:"빛", en:"LIGHT", role:"각성형 딜러",
    portrait:"assets/donghwi.jpg", awakenedPortrait:"assets/donghwi-awakened.jpg",
    quote:"안경을 벗으면 진짜 힘이 깨어난다.",
    cards:[
      ["light_slash","빛의 검격","attack","⚔️","빛을 담은 검으로 5 피해",{damage:5}],
      ["flash","눈부신 섬광","attack","☀️","3 피해와 다음 공격 약화",{damage:3,weaken:1}],
      ["dash","광속 돌진","attack","💫","빠르게 돌진해 6 피해",{damage:6}],
      ["judgment","뒷공부 어택","attack","🔆","강력한 단일 공격, 8 피해",{damage:8}],
      ["handsome_pressure","미남의 압박","attack","👑","4 피해와 약화",{damage:4,weaken:1}],
      ["light_barrier","빛의 장막","defense","🛡️","5 피해 방어",{block:5}],
      ["divine_guard","신성한 보호","defense","✨","8 피해 방어",{block:8}],
      ["shining_glasses","반짝이는 안경","defense","👓","3 방어와 2 반격",{block:3,counter:2}],
      ["radiant_dodge","광휘의 회피","defense","🌟","65% 확률로 공격 회피",{dodgeChance:.65}],
      ["holy_shield","성스러운 방패","defense","🔰","10 피해 방어",{block:10}],
      ["remove_glasses","안경 해제","special","🕶️","각성하고 3턴 동안 공격력 +3",{target:"self",special:"awaken",attackBuff:3,buffTurns:3}],
      ["true_handsome","진정한 미남","special","😎","2턴 동안 공격력 +2",{target:"self",attackBuff:2,buffTurns:2}],
      ["light_rampage","빛의 폭주","special","🌞","모든 상대에게 4 피해",{target:"all",damage:4}],
      ["solar_blessing","태양의 축복","special","🌅","체력 6 회복 및 상태 이상 해제",{target:"self",heal:6,cleanse:true}],
      ["final_radiance","최종 각성: 눈부신 존재","special","💎","각성 상태에서만 사용, 모든 상대에게 8 피해",{target:"all",damage:8,requiresAwakened:true}]
    ]
  },
  {
    id:"hyunwoo", name:"현우", element:"풀", en:"NATURE", role:"함정·지속 피해형",
    portrait:"assets/hyunwoo.jpg", quote:"숲과 귤, 그리고 최애의 힘!",
    cards:[
      ["vine_whip","덩굴 채찍","attack","🌿","4 피해와 2턴 화상(지속 피해)",{damage:4,burn:2,burnTurns:2}],
      ["tangerine_throw","귤 투척","attack","🍊","귤을 던져 5 피해",{damage:5}],
      ["thorn_vine","가시 덩굴","attack","🥀","3 피해와 약화",{damage:3,weaken:1}],
      ["plant_burst","귤 폭발","attack","💥","설치한 식물이 있으면 추가 3 피해",{damage:6,bonusIfPlant:3}],
      ["favorite_cheer","최애의 응원","attack","💚","4 피해, 현우의 다음 공격 +2",{damage:4,selfBuff:2}],
      ["leaf_shield","나뭇잎 방패","defense","🍃","5 피해 방어",{block:5}],
      ["vine_prison","덩굴 감옥","defense","🪴","4 방어와 공격자 약화",{block:4,attackerWeaken:1}],
      ["peel_guard","귤 껍질 방어","defense","🍊","50% 확률 회피",{dodgeChance:.5}],
      ["forest_recovery","메이드의 회복력","defense","🌳","4 회복과 2 방어",{heal:4,block:2}],
      ["maid_service","메이드의 접객","defense","🎀","3 방어와 공격자 약화",{block:3,attackerWeaken:1}],
      ["tangerine_blessing","귤의 축복","special","🍊","체력 5 회복 후 카드 1장 획득",{target:"self",heal:5,draw:1}],
      ["maid_cafe","메이드카페 오픈","special","☕","보호막 5 획득, 2턴 동안 회복 강화",{target:"self",shield:5,regen:2,regenTurns:2}],
      ["otaku_focus","오타쿠의 집념","special","📚","카드 2장 추가 획득",{target:"self",draw:2}],
      ["giant_plant","거대 식물 소환","special","🌱","3턴 동안 턴 시작 시 무작위 적에게 2 피해",{target:"self",plantTurns:3}],
      ["favorite_power","최애를 위한 힘","special","💚","체력이 15 이하라면 공격력 +3, 아니면 +1",{target:"self",special:"lowHpBuff",attackBuff:3,buffTurns:2}]
    ]
  },
  {
    id:"woojin", name:"우진", element:"전기", en:"ELECTRIC", role:"확률 공격·상태 이상형",
    portrait:"assets/woojin.jpg", quote:"탁구대 위에서 번개가 친다!",
    cards:[
      ["electric_smash","전기 스매시","attack","🏓","전기를 담아 6 피해",{damage:6}],
      ["lightning_serve","번개 서브","attack","⚡","4 피해",{damage:4}],
      ["flying_disc","플라잉디스크","attack","🥏","10 피해, 명중 확률 55%",{damage:10,missChance:.45}],
      ["pingpong_combo","탁구 연속타","attack","🏓","3 피해와 추가 2 피해",{damage:5}],
      ["alluring_gaze","매혹의 시선","attack","💫","3 피해와 다음 방어 약화",{damage:3,weaken:1}],
      ["electric_wall","연하들의 보호","defense","🧒","6 피해 방어",{block:6}],
      ["table_return","탁구 리시브","defense","🏓","5 방어와 3 반격",{block:5,counter:3}],
      ["disc_recall","디스크 회수","defense","🥏","5 피해 방어 후 카드 1장 획득",{block:5,draw:1}],
      ["charm_dodge","매혹의 회피","defense","✨","60% 확률 회피",{dodgeChance:.6}],
      ["static_reflect","플라잉디스크 반사","defense","🥏","4 방어와 4 반격",{block:4,counter:4}],
      ["table_spawn","탁구대 소환","special","🏓","탁구대 설치, 다음 공격 +3",{target:"self",attackBuff:3,buffTurns:2}],
      ["thunderstorm","번개 폭풍","special","🌩️","모든 상대에게 4 피해",{target:"all",damage:4}],
      ["fatal_charm","치명적인 매혹","special","💘","상대 한 명을 혼란시켜 다음 공격 대상을 무작위로 변경",{target:"enemy",weaken:1,confuse:1}],
      ["disc_barrage","디스크 난무","special","🥏","모든 상대에게 3 피해, 각 대상 명중률 65%",{target:"all",damage:3,missChance:.35}],
      ["ultimate_smash","궁극의 우둥탁","special","🏆","10 피해, 명중 확률 55%",{target:"enemy",damage:10,missChance:.45}]
    ]
  },
  {
    id:"seojun", name:"서준", element:"어둠", en:"DARK", role:"은신·기습형",
    portrait:"assets/seojun.jpg", quote:"보이지 않는 곳에서 그림자가 움직인다.",
    cards:[
      ["shadow_stab","그림자 찌르기","attack","🗡️","6 피해, 은신 중이면 추가 3 피해",{damage:6,bonusIfHidden:3}],
      ["dark_orb","암흑 구체","attack","🌑","5 피해",{damage:5}],
      ["vanished_strike","사라진 자의 일격","attack","👤","은신 중 8 피해, 아니면 5 피해",{damage:5,bonusIfHidden:3}],
      ["shadow_clone","그림자 분신","attack","👥","두 번의 기습을 합쳐 6 피해",{damage:6}],
      ["invisible_hand","보이지 않는 손","attack","✋","상대의 손패 1장을 무작위로 훔침",{damage:0,steal:1}],
      ["perfect_stealth","완전 은신","defense","🌫️","공격 완전 회피",{dodgeChance:1}],
      ["shadow_shift","그림자 이동","defense","🌀","70% 확률로 공격 회피",{dodgeChance:.7}],
      ["dark_shroud","암흑 장막","defense","🌘","6 피해 방어",{block:6}],
      ["transparent","투명한 존재","defense","👻","50% 확률 회피",{dodgeChance:.5}],
      ["clone_guard","그림자 분신 방어","defense","👥","5 피해 방어와 2 반격",{block:5,counter:2}],
      ["erase_presence","존재감 삭제","special","🫥","은신하고 다음 내 턴까지 공격 대상으로 지정되지 않음",{target:"self",hiddenTurns:1}],
      ["dark_dominion","어둠의 지배","special","🕳️","상대 한 명의 다음 턴을 건너뛰게 함",{target:"enemy",skipTurns:1}],
      ["shadow_swap","그림자 교환","special","🔀","상대의 보호막 4를 빼앗아 내 보호막으로 전환",{target:"enemy",stealShield:4}],
      ["abyss_gate","심연의 문","special","🌀","모든 상대에게 4 피해",{target:"all",damage:4}],
      ["complete_erasure","완전한 소멸","special","🌑","은신하고 다음 공격력 +5",{target:"self",hiddenTurns:1,attackBuff:5,buffTurns:2}]
    ]
  },
  {
    id:"geonwoo", name:"건우", element:"불", en:"FIRE", role:"고위험 폭발형",
    portrait:"assets/geonwoo.jpg", quote:"작은 악마가 큰 불을 일으킨다.",
    cards:[
      ["tiny_fireball","꼬마 화염탄","attack","🔥","4 피해와 2턴 화상",{damage:4,burn:2,burnTurns:2}],
      ["devil_prank","꼬마의 장난","attack","😈","3 피해와 2턴 화상",{damage:3,burn:2,burnTurns:2}],
      ["hellfire","지옥불","attack","🌋","7 피해와 2턴 화상",{damage:7,burn:3,burnTurns:2}],
      ["explosive_jump","폭발 점프","attack","💥","모든 상대에게 3 피해",{target:"all",damage:3}],
      ["cute_feint","귀여운 척","attack","🐣","6 피해",{damage:6}],
      ["fire_wall","불꽃 장벽","defense","🧱","5 방어와 공격자에게 2 화상",{block:5,attackerBurn:2,attackerBurnTurns:2}],
      ["smoke_escape","연막 탈출","defense","💨","75% 확률 회피",{dodgeChance:.75}],
      ["devil_smile","건엄물 먹기","defense","🐟","체력 5 회복",{heal:5}],
      ["small_body","작은 몸집","defense","🐾","60% 확률 회피",{dodgeChance:.6}],
      ["hell_protection","지옥의 보호","defense","🔥","9 피해 방어",{block:9}],
      ["little_demon","꼬마 악마 각성","special","👿","2턴 동안 공격력 +3",{target:"self",attackBuff:3,buffTurns:2}],
      ["fire_prank","불장난","special","🔥","모든 상대에게 2 화상, 2턴 지속",{target:"all",damage:0,burn:2,burnTurns:2}],
      ["evil_aura","악의 기운","special","☠️","상대 한 명의 다음 공격 약화",{target:"enemy",weaken:1}],
      ["hell_gate","뒷공부 개방","special","🌋","모든 상대에게 6 피해",{target:"all",damage:6}],
      ["demon_lord","최종 악마: 건엄의 힘","special","👑","2턴 동안 화상 피해 +2",{target:"self",special:"burnMaster",buffTurns:2}]
    ]
  },
  {
    id:"raehyun", name:"래현", element:"강철", en:"STEEL", role:"고방어·반격형",
    portrait:"assets/raehyun.jpg", quote:"강철처럼 버티고 오토바이처럼 돌진한다.",
    cards:[
      ["steel_fist","강철 주먹","attack","👊","6 피해",{damage:6}],
      ["motorcycle_charge","오토바이 돌진","attack","🏍️","8 피해",{damage:8}],
      ["scrap_throw","쇳덩이 투척","attack","🔩","5 피해",{damage:5}],
      ["swagger_blast","가오 폭발","attack","😎","4 피해와 상대 약화",{damage:4,weaken:1}],
      ["biker_kick","바이커 킥","attack","🥾","6 피해, 보호막 2 무시",{damage:6,pierce:2}],
      ["steel_armor","래엄의 보호","defense","🛡️","8 피해 방어",{block:8}],
      ["bike_shield","오토바이 방패","defense","🏍️","6 방어와 2 반격",{block:6,counter:2}],
      ["absolute_swagger","절대적인 가오","defense","😎","5 방어와 공격자 약화",{block:5,attackerWeaken:1}],
      ["metal_skin","까만 피부","defense","⚙️","보호막 6 획득",{shield:6}],
      ["hold_on","끝까지 버틴다","defense","🧱","체력이 절반 이하라면 10, 아니면 5 방어",{special:"lowHpBlock",block:5}],
      ["full_throttle","풀악셀","special","🏁","다음 공격력 +4",{target:"self",attackBuff:4,buffTurns:2}],
      ["biker_mode","바이커 모드","special","🏍️","공격력 +2와 보호막 4",{target:"self",attackBuff:2,buffTurns:2,shield:4}],
      ["girlfriend_cheer","여자친구의 응원","special","💌","체력 5 회복과 공격력 +2",{target:"self",heal:5,attackBuff:2,buffTurns:2}],
      ["steel_gang","강철 폭주족","special","⚙️","모든 상대에게 4 피해",{target:"all",damage:4}],
      ["last_rider","야차의 신","special","🏆","체력이 절반 이하라면 공격력 +6, 아니면 +3",{target:"self",special:"lastRider",attackBuff:6,buffTurns:2}]
    ]
  },
  {
    id:"siwan", name:"시완", element:"물", en:"WATER", role:"회복·제압형",
    portrait:"assets/siwan.jpg", quote:"부엉이와 코알라의 조화.",
    cards:[
      ["water_cannon","부엉이 소환","attack","🦉","5 피해",{damage:5}],
      ["tsunami","코알라 소환","attack","🐨","모든 상대에게 6 피해",{target:"all",damage:6}],
      ["water_spear","시엄강타","attack","👩‍🍼","7 피해",{damage:7}],
      ["whirlpool","하얘지기","attack","⬜","모든 상대에게 3 피해와 약화",{target:"all",damage:3,weaken:1}],
      ["pressure","뱃살공격","attack","💪","10 피해, 보호막 3 무시",{damage:10,pierce:3}],
      ["water_curtain","뱃살방어","defense","🫧","5 피해 방어",{block:5}],
      ["deep_protection","부엉이의 가호","defense","🦉","9 피해 방어",{block:9}],
      ["tide_push","시엄의 보호","defense","👩‍🍼","4 방어와 2 반격",{block:4,counter:2}],
      ["water_drop","아주 빠르게","defense","🏃‍♀️‍➡️","75% 확률로 회피",{dodgeChance:.75}],
      ["deep_armor","처먹기","defense","🍖","체력 7 회복",{heal:7}],
      ["giant_wave","부엉이 많이 소환","special","🦉🦉🦉","모든 상대에게 5 피해",{target:"all",damage:5}],
      ["rain","일간베스트 저장소","special","🟥","모든 상대의 다음 공격 약화",{target:"all",weaken:1}],
      ["purification","하얀 피부","special","⬜","화상과 약화 제거, 체력 3 회복",{target:"self",cleanse:true,heal:3}],
      ["sea_ruler","ㅇㄱㅇ의 지배자","special","👑","체력 5 회복과 보호막 5",{target:"self",heal:5,shield:5}],
      ["deep_awakening","일베 각성","special","⭕ㅂ","2턴 동안 공격력 +3",{target:"self",attackBuff:3,buffTurns:2}]
    ]
  }
];

export const CARD_TYPES = {
  attack:{label:"공격",className:"attack",color:"#bd3d48"},
  defense:{label:"방어",className:"defense",color:"#347ac1"},
  special:{label:"특수",className:"special",color:"#8052a9"}
};

export function getCharacter(idOrName){
  return CHARACTERS.find(c=>c.id===idOrName || c.name===idOrName);
}
