/**
 * All achievements, in the order the game stores them.
 *
 * Titles, descriptions and versions come from wiki-data.json (regenerate it with
 * `node scripts/import-wiki.mjs`). Condition keys and counter types match a real
 * save file. Icons are public/achievements/<KEY>.png.
 *
 * Row: [key, condition keys separated by spaces, counter?]
 * A counter belongs to the achievement's single condition, which then carries a
 * numeric "Value" next to its "Completed" flag.
 *   max   value at which the achievement counts as complete
 *   type  BSON number type, used only for values a file did not already contain
 *   unit  label shown next to the input
 */
import wikiData from './wiki-data.json' with { type: 'json' };

export interface Counter {
  max: number;
  type: 'int32' | 'double';
  unit: string;
}

export interface AchievementInfo {
  key: string;
  title: string;
  description: string;
  /** Game version that introduced it. */
  version: string;
  conditions: string[];
  counter?: Counter;
}

type Row = [key: string, conditions: string, counter?: Counter];

const int = (max: number, unit: string): Counter => ({ max, type: 'int32', unit });
const float = (max: number, unit: string): Counter => ({ max, type: 'double', unit });
const kills = (ids: string) => ids.split(' ').map((id) => `NPC_KILLED_${id}`).join(' ');

const ROWS: Row[] = [
  ['TIMBER', 'ITEM_PICKUP_9'],
  ['BENCHED', 'ITEM_PICKUP_36'],
  ['NO_HOBO', 'PROGRESSION_EVENT_8'],
  ['OBTAIN_HAMMER', 'ITEM_PICKUP_2775'],
  ['OOO_SHINY', 'TILE_DESTROYED_7'],
  ['HEART_BREAKER', 'TILE_DESTROYED_12'],
  ['HEAVY_METAL', 'ITEM_PICKUP_35'],
  ['I_AM_LOOT', 'Peek'],
  ['STAR_POWER', 'Use'],
  ['HOLD_ON_TIGHT', 'Equip'],
  ['EYE_ON_YOU', 'NPC_KILLED_4'],
  ['SMASHING_POPPET', 'PROGRESSION_EVENT_7'],
  ['WORM_FODDER', 'NPC_KILLED_13'],
  ['MASTERMIND', 'NPC_KILLED_266'],
  ['WHERES_MY_HONEY', 'Reach'],
  ['STING_OPERATION', 'NPC_KILLED_222'],
  ['BONED', 'NPC_KILLED_35'],
  ['DUNGEON_HEIST', 'ITEM_PICKUP_327 PROGRESSION_EVENT_19'],
  ['ITS_GETTING_HOT_IN_HERE', 'Reach'],
  ['MINER_FOR_FIRE', 'ITEM_PICKUP_122'],
  ['STILL_HUNGRY', 'NPC_KILLED_113'],
  ['ITS_HARD', 'PROGRESSION_EVENT_9'],
  ['BEGONE_EVIL', 'PROGRESSION_EVENT_6'],
  ['EXTRA_SHINY', 'TILE_DESTROYED_107'],
  ['HEAD_IN_THE_CLOUDS', 'Equip'],
  ['LIKE_A_BOSS', 'ITEM_PICKUP_1133'],
  ['BUCKETS_OF_BOLTS', kills('125 127 134')],
  ['DRAX_ATTAX', 'ITEM_PICKUP_579'],
  ['PHOTOSYNTHESIS', 'TILE_DESTROYED_211'],
  ['GET_A_LIFE', 'Use'],
  ['THE_GREAT_SOUTHERN_PLANTKILL', 'NPC_KILLED_262'],
  ['TEMPLE_RAIDER', 'PROGRESSION_EVENT_22'],
  ['LIHZAHRDIAN_IDOL', 'NPC_KILLED_245'],
  ['ROBBING_THE_GRAVE', 'ITEM_PICKUP_1513'],
  ['BIG_BOOTY', 'PROGRESSION_EVENT_20'],
  ['FISH_OUT_OF_WATER', 'NPC_KILLED_370'],
  ['OBSESSIVE_DEVOTION', 'NPC_KILLED_439'],
  ['STAR_DESTROYER', kills('517 422 507 493')],
  ['CHAMPION_OF_TERRARIA', 'NPC_KILLED_398'],
  ['BLOODBATH', 'PROGRESSION_EVENT_5'],
  ['SLIPPERY_SHINOBI', 'NPC_KILLED_50'],
  ['GOBLIN_PUNTER', 'PROGRESSION_EVENT_10'],
  ['WALK_THE_PLANK', 'PROGRESSION_EVENT_11'],
  ['KILL_THE_SUN', 'PROGRESSION_EVENT_3'],
  ['DO_YOU_WANT_TO_SLAY_A_SNOWMAN', 'PROGRESSION_EVENT_12'],
  ['TIN_FOIL_HATTER', 'PROGRESSION_EVENT_13'],
  ['BALEFUL_HARVEST', 'PROGRESSION_EVENT_15'],
  ['ICE_SCREAM', 'PROGRESSION_EVENT_14'],
  ['STICKY_SITUATION', 'PROGRESSION_EVENT_16'],
  ['REAL_ESTATE_AGENT', 'PROGRESSION_EVENT_17'],
  ['NOT_THE_BEES', 'Use'],
  ['JEEPERS_CREEPERS', 'Reach'],
  ['FUNKYTOWN', 'Reach'],
  ['INTO_ORBIT', 'Reach'],
  ['ROCK_BOTTOM', 'Reach'],
  ['MECHA_MAYHEM', 'PROGRESSION_EVENT_21'],
  ['GELATIN_WORLD_TOUR',
    kills('-5 -6 1 81 71 -3 147 138 -10 50 59 16 -7 244 -8 -1 -2 184 204 225 -9 141 183 -4')],
  ['FASHION_STATEMENT', 'Equip'],
  ['VEHICULAR_MANSLAUGHTER', 'Hit'],
  ['BULLDOZER', 'Pick', int(10_000, 'tiles')],
  ['THERE_ARE_SOME_WHO_CALL_HIM', 'NPC_KILLED_45'],
  ['DECEIVER_OF_FOOLS', 'NPC_KILLED_196'],
  ['SWORD_OF_THE_HERO', 'ITEM_PICKUP_757'],
  ['LUCKY_BREAK', 'Hit'],
  ['THROWING_LINES', 'Use'],
  ['DYE_HARD', 'Equip'],
  ['SICK_THROW', 'ITEM_PICKUP_3389'],
  // 1 gold coin = 10,000 copper coins.
  ['FREQUENT_FLYER', 'Pay', float(10_000, 'copper coins')],
  ['THE_CAVALRY', 'Equip'],
  ['COMPLETELY_AWESOME', 'ITEM_PICKUP_98'],
  ['TIL_DEATH', 'NPC_KILLED_53'],
  ['ARCHAEOLOGIST', 'NPC_KILLED_52'],
  ['PRETTY_IN_PINK', 'NPC_KILLED_-4'],
  ['RAINBOWS_AND_UNICORNS', 'Use'],
  ['YOU_AND_WHAT_ARMY', 'Spawn'],
  ['PRISMANCER', 'ITEM_PICKUP_495'],
  ['IT_CAN_TALK', 'PROGRESSION_EVENT_18'],
  ['WATCH_YOUR_STEP', 'Hit'],
  // 26.2 miles = 69,168 tiles; assumes the game counts 16 pixels per tile.
  ['MARATHON_MEDALIST', 'Move', float(1_106_688, 'pixels walked')],
  ['GLORIOUS_GOLDEN_POLE', 'ITEM_PICKUP_2294'],
  ['SERVANT_IN_TRAINING', 'Finish'],
  ['GOOD_LITTLE_SLAVE', 'Finish', int(10, 'quests')],
  ['TROUT_MONKEY', 'Finish', int(25, 'quests')],
  ['FAST_AND_FISHIOUS', 'Finish', int(50, 'quests')],
  ['SUPREME_HELPER_MINION', 'Finish', int(200, 'quests')],
  ['TOPPED_OFF', 'Use'],
  ['SLAYER_OF_WORLDS', kills('13 113 125 4 266 35 50 222 134 127 262 245 439 398 370')],
  ['YOU_CAN_DO_IT', 'PROGRESSION_EVENT_1'],
  ['MATCHING_ATTIRE', 'Equip'],
  ['DEFEAT_EMPRESS_OF_LIGHT', 'NPC_KILLED_636'],
  ['DEFEAT_QUEEN_SLIME', 'NPC_KILLED_657'],
  ['DEFEAT_DREADNAUTILUS', 'NPC_KILLED_618'],
  ['DEFEAT_OLD_ONES_ARMY_TIER3', 'PROGRESSION_EVENT_23'],
  ['GET_ZENITH', 'ITEM_PICKUP_4956'],
  ['GET_TERRASPARK_BOOTS', 'ITEM_PICKUP_5000'],
  ['FLY_A_KITE_ON_A_WINDY_DAY', 'Use'],
  ['FOUND_GRAVEYARD', 'Reach'],
  ['GO_LAVA_FISHING', 'Do'],
  ['TURN_GNOME_TO_STATUE', 'PROGRESSION_EVENT_24'],
  ['TALK_TO_NPC_AT_MAX_HAPPINESS', 'Do'],
  ['PET_THE_PET', 'Do'],
  ['FIND_A_FAIRY', 'Do'],
  ['THROW_A_PARTY', 'PROGRESSION_EVENT_25'],
  ['DIE_TO_DEAD_MANS_CHEST', 'Do'],
  ['DEFEAT_DEERCLOPS', 'NPC_KILLED_668'],
  ['GET_GOLDEN_DELIGHT', 'ITEM_PICKUP_4022'],
  ['DRINK_BOTTLED_WATER_WHILE_DROWNING', 'Use'],
  ['GET_CELL_PHONE', 'ITEM_PICKUP_3124'],
  ['GET_ANKH_SHIELD', 'ITEM_PICKUP_1613'],
  ['GAIN_TORCH_GODS_FAVOR', 'Use'],
  ['PLAY_ON_A_SPECIAL_SEED', 'Do'],
  ['ALL_TOWN_SLIMES', 'PROGRESSION_EVENT_26'],
  ['TRANSMUTE_ITEM', 'PROGRESSION_EVENT_27'],
  ['PURIFY_ENTIRE_WORLD', 'Do'],
  ['TO_INFINITY_AND_BEYOND', 'Do'],
  ['BOOK_WORM', 'PROGRESSION_EVENT_29'],
  ['BOULDER_LORD', 'PROGRESSION_EVENT_30'],
  ['QUEEN_MACHINE', 'PROGRESSION_EVENT_31'],
  ['ROLLIN_IN_YOUR_GRAVE', 'PROGRESSION_EVENT_32'],
  ['FEAR_THE_SUN', 'PROGRESSION_EVENT_33'],
  ['ITS_SHALING_OUTSIDE', 'PROGRESSION_EVENT_34'],
  ['EXTRA_LIFE', 'PROGRESSION_EVENT_35'],
  ['GRAVE_MISTAKE', 'PROGRESSION_EVENT_36'],
  ['SPICY_LICKS', 'PROGRESSION_EVENT_37'],
  ['ORGANIZED_CHAOS', 'ITEM_PICKUP_1326'],
  ['ON_FLEEK', 'PROGRESSION_EVENT_38'],
  ['FORTUNE_FAVORS_THE_BOULD', 'PROGRESSION_EVENT_39'],
  ['TRAINING_DAY', 'PROGRESSION_EVENT_40'],
  ['MINI_ME', 'PROGRESSION_EVENT_41'],
  ['TERRARIST', 'PROGRESSION_EVENT_42'],
  ['NEW_DIGS', 'PROGRESSION_EVENT_43'],
  ['MY_PEOPLE_NEED_ME', 'PROGRESSION_EVENT_44'],
  ['GOING_OLDSCHOOL', 'Do'],
  ['SEA_YOU_LATER', 'ITEM_PICKUP_5358'],
  ['TRASH_COMPACTOR', 'PROGRESSION_EVENT_45'],
  ['CONSERVATIONIST', 'Do', int(100, 'trees')],
  ['INTERDIMENSIONAL_RECYCLING', 'PROGRESSION_EVENT_46'],
];

const wikiByKey = new Map(wikiData.map((entry) => [entry.key, entry]));

export const CATALOG: readonly AchievementInfo[] = ROWS.map(([key, conditions, counter]) => {
  const wiki = wikiByKey.get(key);
  if (!wiki) throw new Error(`wiki-data.json has no entry for ${key}.`);
  const { title, description, version } = wiki;
  return { key, title, description, version, conditions: conditions.split(' '), counter };
});

export const CATALOG_BY_KEY: ReadonlyMap<string, AchievementInfo> = new Map(CATALOG.map((a) => [a.key, a]));
