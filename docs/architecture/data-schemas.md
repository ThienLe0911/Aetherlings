# Đặc tả Schema Dữ liệu & Cấu hình — Aetherlings

Tất cả dữ liệu gameplay được định nghĩa dưới dạng JSON tĩnh tại `src/data/` và kiểm chứng tự động ở bước build/test. Mọi văn bản hiển thị sử dụng khóa dịch (`i18nKey`) tra cứu trong `src/i18n/vi.json` và `src/i18n/en.json`.

---

## 1. Cấu hình Vật phẩm (`src/data/items.config.json`)
Định nghĩa toàn bộ Ngọc thu phục, Dược phẩm hồi phục, Vật phẩm gắn (Held Items) và Vật phẩm cốt truyện (Key Items).

```json
{
  "version": 1,
  "items": [
    {
      "id": "aether_orb",
      "category": "capture",
      "nameKey": "item.aether_orb.name",
      "descKey": "item.aether_orb.desc",
      "iconFrame": "orb_basic",
      "buyPrice": 150,
      "sellPrice": 75,
      "usableInBattle": true,
      "usableInOverworld": false,
      "effect": {
        "type": "capture",
        "catchMultiplier": 1.0
      }
    },
    {
      "id": "dew_potion",
      "category": "medicine",
      "nameKey": "item.dew_potion.name",
      "descKey": "item.dew_potion.desc",
      "iconFrame": "potion_dew",
      "buyPrice": 120,
      "sellPrice": 60,
      "usableInBattle": true,
      "usableInOverworld": true,
      "effect": {
        "type": "heal_hp",
        "amount": 35
      }
    },
    {
      "id": "charcoal_charm",
      "category": "held",
      "nameKey": "item.charcoal_charm.name",
      "descKey": "item.charcoal_charm.desc",
      "iconFrame": "charm_fire",
      "buyPrice": 600,
      "sellPrice": 300,
      "usableInBattle": false,
      "usableInOverworld": false,
      "effect": {
        "type": "element_boost",
        "element": "fire",
        "multiplier": 1.15
      }
    }
  ]
}
```
- **Các nhóm `category`:** `capture` | `medicine` | `held` | `key_item`.
- **Các loại `effect.type`:** `capture`, `heal_hp`, `heal_hp_percent`, `revive`, `restore_stamina`, `cure_status`, `element_boost`, `exp_boost`, `quest_key`.

---

## 2. Cấu hình Tinh Linh & Chiêu thức (`creatures.config.json` & `moves.config.json`)

### 2.1. Tinh Linh (`src/data/creatures.config.json`)
```json
{
  "version": 1,
  "creatures": [
    {
      "id": "pyrokit",
      "dexNumber": 1,
      "nameKey": "creature.pyrokit.name",
      "loreKey": "creature.pyrokit.lore",
      "elements": ["fire"],
      "spriteId": "creature_pyrokit",
      "rarity": "starter",
      "catchRate": 45,
      "baseExpYield": 64,
      "baseStats": {
        "hp": 46,
        "atk": 58,
        "def": 43,
        "spd": 62
      },
      "learnset": [
        { "level": 1, "moveId": "quick_paw" },
        { "level": 4, "moveId": "ember_dash" },
        { "level": 9, "moveId": "flame_pounce" },
        { "level": 14, "moveId": "blazing_howl" }
      ],
      "evolution": {
        "targetId": "flarevulp",
        "minLevel": 15,
        "requiredItemId": null
      },
      "futureExpansion": {
        "stage3EvolutionCondition": "part2_solar_stone",
        "awakeningTraitSlotReserved": true
      }
    }
  ]
}
```

### 2.2. Chiêu thức & Cửa sổ Căn Nhịp (`src/data/moves.config.json`)
```json
{
  "version": 1,
  "moves": [
    {
      "id": "ember_dash",
      "nameKey": "move.ember_dash.name",
      "descKey": "move.ember_dash.desc",
      "element": "fire",
      "category": "physical",
      "power": 45,
      "accuracy": 100,
      "staminaCost": 6,
      "vfxId": "vfx_fire_slash",
      "actionCommand": {
        "pattern": "shrink_ring",
        "approachDurationMs": 650,
        "goodWindowMs": 210,
        "perfectWindowMs": 90,
        "perfectBonusMultiplier": 1.25,
        "goodBonusMultiplier": 1.12
      },
      "secondaryEffect": {
        "type": "burn",
        "chance": 0.15
      }
    }
  ]
}
```

---

## 3. Cấu hình Bản đồ & Vật thể Tương tác (`maps/*.map.json` & `map-items.config.json`)

### 3.1. Bản đồ (`src/data/maps/<mapId>.map.json`)
Mỗi ô bản đồ kích thước chuẩn `16×16 px` trên khung gốc `480×270` (`30×17` ô nhìn thấy cùng lúc).
```json
{
  "id": "starter_village",
  "nameKey": "map.starter_village.name",
  "biome": "village",
  "isSafeHaven": true,
  "bgmId": "bgm_village_breeze",
  "ambientLighting": "warm_daylight",
  "weatherParticle": "drifting_petals",
  "width": 44,
  "height": 34,
  "tileSize": 16,
  "layers": {
    "ground": ["...mã tile nén RLE hoặc mảng số..."],
    "decor": ["..."],
    "collision": ["0: đi được, 1: tường/cây, 2: nước, 3: gờ nhảy xuống, 4: gờ nhảy ngang, 5: khe suối nhảy qua được, 6: bụi cỏ cao"],
    "overhead": ["...tán cây/mái nhà vẽ đè lên nhân vật..."]
  },
  "portals": [
    {
      "x": 43,
      "y": 16,
      "width": 1,
      "height": 3,
      "targetMapId": "emerald_meadow",
      "targetX": 2,
      "targetY": 16,
      "targetFacing": "right",
      "transition": "slide_fade",
      "requiredFlag": "flag_chosen_starter"
    }
  ],
  "encounterTable": null,
  "npcs": [
    {
      "id": "npc_prof_linh",
      "spriteId": "npc_professor",
      "x": 20,
      "y": 12,
      "facing": "down",
      "patrolPath": [],
      "scenarioTriggerId": "scn_intro_choose_starter"
    }
  ]
}
```

### 3.2. Cấu hình Vật thể & Vật phẩm Trên Bản Đồ (`src/data/map-items.config.json`)
Quản lý tập trung toàn bộ **Khối Bí Ẩn `?` (húc/nhảy chạm kiểu Mario)**, **Rương báu**, **Lửa trại / Đá hồi phục**, **Công tắc & Cầu cơ khí** và **Biển chỉ dẫn** trên mọi bản đồ để đồng bộ trạng thái đã mở/chưa mở vào file Save:
```json
{
  "version": 1,
  "mapObjects": [
    {
      "uid": "meadow_qblock_01",
      "mapId": "emerald_meadow",
      "type": "mystery_block",
      "x": 18,
      "y": 11,
      "elevationZ": 12,
      "requireJumpHit": true,
      "persistent": true,
      "reward": {
        "itemId": "aether_orb",
        "quantity": 3,
        "coins": 50
      }
    },
    {
      "uid": "meadow_campfire_haven",
      "mapId": "traveler_campfire",
      "type": "rest_campfire",
      "x": 14,
      "y": 10,
      "persistent": false,
      "healFullParty": true,
      "setRespawnPoint": true,
      "restDialogueKey": "haven.campfire.rest_msg"
    },
    {
      "uid": "glowwood_switch_bridge_a",
      "mapId": "glowshroom_woods",
      "type": "floor_switch",
      "x": 25,
      "y": 9,
      "persistent": true,
      "setsWorldFlag": "flag_glowwood_bridge_a_open",
      "unlockTiles": [
        { "x": 28, "y": 9, "newGroundTile": 24, "newCollision": 0 },
        { "x": 29, "y": 9, "newGroundTile": 24, "newCollision": 0 }
      ]
    }
  ]
}
```

---

## 4. Cơ chế Kịch bản & Nhiệm vụ (`src/data/scenarios/*.scenario.json`)
Kịch bản vận hành theo mô hình **Conditioned Event Nodes** (rẽ nhánh theo `worldFlags`, vật phẩm đang giữ hoặc trạng thái nhiệm vụ, không hardcode `if/else` rải rác):

```json
{
  "version": 1,
  "quests": [
    {
      "id": "mq_01_first_partner",
      "type": "main",
      "titleKey": "quest.mq_01.title",
      "steps": [
        { "id": "talk_prof", "objectiveKey": "quest.mq_01.step1", "doneWhenFlag": "flag_chosen_starter" },
        { "id": "clear_meadow_trial", "objectiveKey": "quest.mq_01.step2", "doneWhenFlag": "flag_badge_forest" }
      ]
    }
  ],
  "scenarios": [
    {
      "id": "scn_shrine_leader_sylva",
      "branches": [
        {
          "whenFlagsAll": ["flag_badge_forest"],
          "actions": [
            { "type": "dialogue", "speakerKey": "npc.sylva.name", "textKey": "dlg.sylva.after_win" }
          ]
        },
        {
          "whenFlagsAll": [],
          "actions": [
            { "type": "dialogue", "speakerKey": "npc.sylva.name", "textKey": "dlg.sylva.pre_battle" },
            {
              "type": "start_trainer_battle",
              "trainerId": "leader_sylva",
              "onVictoryActions": [
                { "type": "set_flag", "flag": "flag_badge_forest" },
                { "type": "give_item", "itemId": "sylvan_seal", "quantity": 1 },
                { "type": "dialogue", "speakerKey": "npc.sylva.name", "textKey": "dlg.sylva.victory_gift" },
                { "type": "auto_save" }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

---

## 5. Schema Lưu State & Tương thích Tiến Phần 2 (`SaveDataV1`)
```json
{
  "schemaVersion": 1,
  "savedAtIso": "2026-12-14T16:00:00.000Z",
  "playTimeSeconds": 4320,
  "settings": {
    "locale": "vi",
    "bgmVolume": 0.75,
    "sfxVolume": 0.85,
    "timingMode": "standard"
  },
  "player": {
    "name": "Lữ Khách",
    "coins": 2450,
    "mapId": "harbor_town",
    "x": 16,
    "y": 14,
    "facing": "down",
    "lastHavenRespawn": { "mapId": "harbor_town", "x": 16, "y": 14 },
    "shrineSeals": ["sylvan_seal", "tidal_seal"]
  },
  "party": ["...tối đa 4 CreatureInstance..."],
  "sanctuaryBox": ["...danh sách CreatureInstance dự bị..."],
  "dex": {
    "seenIds": ["pyrokit", "flarevulp", "mossling"],
    "caughtIds": ["pyrokit", "flarevulp"]
  },
  "inventory": {
    "aether_orb": 12,
    "dew_potion": 6
  },
  "worldState": {
    "flags": ["flag_chosen_starter", "flag_badge_forest"],
    "openedMapObjects": ["meadow_qblock_01", "glowwood_switch_bridge_a"],
    "defeatedTrainers": ["scout_minh", "leader_sylva"],
    "activeQuestIds": ["mq_02_tidal_shrine"],
    "completedQuestIds": ["mq_01_first_partner", "sq_01_lost_lantern"]
  },
  "expansionHooks": {
    "part1Cleared": false,
    "northernAstralGateInspected": false,
    "astralRelicShards": [],
    "reservedSanctuaryPlotLevel": 0
  }
}
```
