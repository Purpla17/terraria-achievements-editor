/**
 * Readable names for condition keys.
 *
 * The number in ITEM_PICKUP_n, NPC_KILLED_n and TILE_DESTROYED_n is a game ID
 * (checked against the wiki's ID pages). Some conditions accept a whole group
 * and appear to be named after one ID in it, e.g. ITEM_PICKUP_2775 stands for
 * any hammer. Those labels describe the group, based on the achievement's
 * requirement. PROGRESSION_EVENT_n has no public ID table, so each label comes
 * from the one achievement that uses it.
 */

const ITEMS: Record<number, string> = {
  9: 'Obtain any wood',
  35: 'Obtain an iron or lead anvil',
  36: 'Obtain any work bench',
  98: 'Obtain the Minishark',
  122: 'Obtain the Molten Pickaxe',
  327: 'Obtain a Golden Key',
  495: 'Obtain the Rainbow Rod',
  579: 'Obtain a Drax or Pickaxe Axe',
  757: 'Obtain the Terra Blade',
  1133: 'Obtain a boss-summoning item',
  1326: 'Obtain the Rod of Discord',
  1513: 'Obtain a rare post-Plantera Dungeon weapon',
  1613: 'Obtain the Ankh Shield',
  2294: 'Obtain the Golden Fishing Rod',
  2775: 'Obtain any hammer',
  3124: 'Obtain the Cell Phone',
  3389: 'Obtain the Terrarian',
  4022: 'Obtain a Golden Delight',
  4956: 'Obtain the Zenith',
  5000: 'Obtain the Terraspark Boots',
  5358: 'Obtain the Shellphone',
};

const TILES: Record<number, string> = {
  7: 'Mine any ore',
  12: 'Break a Life Crystal',
  107: 'Mine any Hardmode ore',
  211: 'Mine Chlorophyte Ore',
};

const NPCS: Record<number, string> = {
  [-10]: 'Jungle Slime', [-9]: 'Yellow Slime', [-8]: 'Red Slime', [-7]: 'Purple Slime',
  [-6]: 'Black Slime', [-5]: 'Baby Slime', [-4]: 'Pinky', [-3]: 'Green Slime', [-2]: 'Slimer',
  [-1]: 'Slimeling', 1: 'Blue Slime', 4: 'Eye of Cthulhu', 13: 'Eater of Worlds', 16: 'Mother Slime',
  35: 'Skeletron', 45: 'Tim', 50: 'King Slime', 52: 'Doctor Bones', 53: 'The Groom', 59: 'Lava Slime',
  71: 'Dungeon Slime', 81: 'Corrupt Slime', 113: 'Wall of Flesh', 125: 'The Twins',
  127: 'Skeletron Prime', 134: 'The Destroyer', 138: 'Illuminant Slime', 141: 'Toxic Sludge',
  147: 'Ice Slime', 183: 'Crimslime', 184: 'Spiked Ice Slime', 196: 'Nymph',
  204: 'Spiked Jungle Slime', 222: 'Queen Bee', 225: 'Umbrella Slime', 244: 'Rainbow Slime',
  245: 'Golem', 262: 'Plantera', 266: 'Brain of Cthulhu', 370: 'Duke Fishron', 398: 'Moon Lord',
  422: 'Vortex Pillar', 439: 'Lunatic Cultist', 493: 'Stardust Pillar', 507: 'Nebula Pillar',
  517: 'Solar Pillar', 618: 'Dreadnautilus', 636: 'Empress of Light', 657: 'Queen Slime',
  668: 'Deerclops',
};

const EVENTS: Record<number, string> = {
  1: 'Survive your first full night',
  3: 'Survive a Solar Eclipse',
  5: 'Survive a Blood Moon',
  6: 'Destroy a Demon or Crimson Altar in Hardmode',
  7: 'Smash a Shadow Orb or Crimson Heart',
  8: 'Move a town NPC into a house',
  9: 'Enter Hardmode',
  10: 'Defeat a Goblin Army',
  11: 'Defeat a Pirate Invasion',
  12: 'Defeat the Frost Legion',
  13: 'Defeat the Martian invasion',
  14: 'Reach wave 15 of the Frost Moon',
  15: 'Reach wave 15 of the Pumpkin Moon',
  16: 'Defeat King Slime during Slime Rain',
  17: 'House every town NPC',
  18: 'House the Truffle above ground',
  19: 'Unlock a Gold Chest in the Dungeon',
  20: 'Open a Biome Chest',
  21: 'Defeat all three mechanical bosses at once',
  22: 'Open the Jungle Temple door',
  23: "Beat the final tier of the Old One's Army",
  24: 'Turn a Gnome into a statue',
  25: 'Throw a party',
  26: 'House every Town Slime',
  27: 'Transmute an item in Shimmer',
  29: 'Complete the Bestiary',
  30: 'Defeat the Moon Lord on a For the Worthy world',
  31: 'Defeat Mechdusa',
  32: 'Ride a Coffin Minecart',
  33: 'Get sunburned as a vampire',
  34: 'Survive a boulder rain',
  35: 'Cheat death as a Hardcore character',
  36: 'Kill with a Tombstone',
  37: 'Play The Axe or a guitar',
  38: 'Wear Sunglasses on a sunny day',
  39: 'Activate a Rainbow Boulder',
  40: 'Use both Advanced Combat Techniques books',
  41: 'Wear the Moon Lord vanity set',
  42: 'Hit an NPC with a Flymeal',
  43: 'Soak a town NPC in Shimmer',
  44: 'Leave through the top of the world',
  45: 'Research half of all Journey Mode items',
  46: 'Have the Dryad purify a Joja Cola',
};

/**
 * Flag names such as "Use" mean something different in each achievement, so
 * these are looked up by achievement key and condition key together.
 */
const FLAGS: Record<string, string> = {
  'I_AM_LOOT/Peek': 'Open a Gold Chest',
  'STAR_POWER/Use': 'Use a Mana Crystal',
  'HOLD_ON_TIGHT/Equip': 'Equip a grappling hook',
  'WHERES_MY_HONEY/Reach': 'Enter a Bee Hive',
  'ITS_GETTING_HOT_IN_HERE/Reach': 'Reach the Underworld',
  'HEAD_IN_THE_CLOUDS/Equip': 'Equip wings',
  'GET_A_LIFE/Use': 'Use a Life Fruit',
  'NOT_THE_BEES/Use': 'Fire a Bee Gun in Bee armor',
  'JEEPERS_CREEPERS/Reach': 'Enter a Spider Nest',
  'FUNKYTOWN/Reach': 'Find a surface Glowing Mushroom biome',
  'INTO_ORBIT/Reach': 'Reach Space',
  'ROCK_BOTTOM/Reach': 'Reach the bottom of the Underworld',
  'FASHION_STATEMENT/Equip': 'Fill all three social armor slots',
  'VEHICULAR_MANSLAUGHTER/Hit': 'Hit an enemy with a minecart',
  'BULLDOZER/Pick': 'Tiles mined',
  'LUCKY_BREAK/Hit': 'Barely survive fall damage',
  'THROWING_LINES/Use': 'Throw a yoyo',
  'DYE_HARD/Equip': 'Fill every dye slot',
  'FREQUENT_FLYER/Pay': 'Coins paid to the Nurse',
  'THE_CAVALRY/Equip': 'Equip a mount',
  'RAINBOWS_AND_UNICORNS/Use': 'Fire a Rainbow Gun while riding a Unicorn',
  'YOU_AND_WHAT_ARMY/Spawn': 'Summon nine minions',
  'WATCH_YOUR_STEP/Hit': 'Be killed by an underground trap',
  'MARATHON_MEDALIST/Move': 'Distance travelled on foot',
  'SERVANT_IN_TRAINING/Finish': 'Finish an Angler quest',
  'GOOD_LITTLE_SLAVE/Finish': 'Angler quests finished',
  'TROUT_MONKEY/Finish': 'Angler quests finished',
  'FAST_AND_FISHIOUS/Finish': 'Angler quests finished',
  'SUPREME_HELPER_MINION/Finish': 'Angler quests finished',
  'TOPPED_OFF/Use': 'Reach maximum health and mana',
  'MATCHING_ATTIRE/Equip': 'Wear head, chest and leg armor',
  'FLY_A_KITE_ON_A_WINDY_DAY/Use': 'Fly a kite on a Windy Day',
  'FOUND_GRAVEYARD/Reach': 'Enter a Graveyard',
  'GO_LAVA_FISHING/Do': 'Catch something in lava',
  'TALK_TO_NPC_AT_MAX_HAPPINESS/Do': 'Talk to a fully happy NPC',
  'PET_THE_PET/Do': 'Pet a town pet',
  'FIND_A_FAIRY/Do': 'Encounter a Fairy',
  'DIE_TO_DEAD_MANS_CHEST/Do': "Die to a Dead Man's Chest",
  'DRINK_BOTTLED_WATER_WHILE_DROWNING/Use': 'Drink Bottled Water while drowning',
  'GAIN_TORCH_GODS_FAVOR/Use': "Use the Torch God's Favor",
  'PLAY_ON_A_SPECIAL_SEED/Do': 'Enter a special-seed world',
  'PURIFY_ENTIRE_WORLD/Do': 'Purify the whole world',
  'TO_INFINITY_AND_BEYOND/Do': 'Fly a drone past the top of the world',
  'GOING_OLDSCHOOL/Do': 'Click the sun or moon on the title screen',
  'CONSERVATIONIST/Do': 'Trees planted',
};

const lookup = (table: Record<string | number, string>, key: string | number): string | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** A readable label, or the raw condition key when there is none. */
export function conditionLabel(achievement: string, condition: string): string {
  const flag = lookup(FLAGS, `${achievement}/${condition}`);
  if (flag) return flag;

  const match = /^(NPC_KILLED|ITEM_PICKUP|TILE_DESTROYED|PROGRESSION_EVENT)_(-?\d+)$/.exec(condition);
  if (!match) return condition;
  const [, kind, id] = match;
  if (kind === 'NPC_KILLED') {
    const npc = lookup(NPCS, id);
    return npc ? `Defeat ${npc}` : condition;
  }
  const table = kind === 'ITEM_PICKUP' ? ITEMS : kind === 'TILE_DESTROYED' ? TILES : EVENTS;
  return lookup(table, id) ?? condition;
}
