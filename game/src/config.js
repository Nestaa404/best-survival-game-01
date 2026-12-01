// config.js — every tuned number for RIMBA lives here, so balancing is one file.
export const TILE = 32;
export const WORLD_W = 96;
export const WORLD_H = 96;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// One full day is 150 seconds: 55% daylight, 45% night.
export const DAY_LENGTH = 150;
export const DAY_FRACTION = 0.55;
export const NIGHTS_TO_WIN = 5;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 13;
export const REACH = 78;

export const WOLF_SPEED = 132;
export const WOLF_CHASE_RADIUS = 300;
export const WOLF_ATTACK_DAMAGE = 9;
export const WOLF_ATTACK_COOLDOWN = 1.1;
export const WOLF_HP = 2; // hits with a spear (3 without)
export const MAX_WOLVES = 4;

export const HUNGER_DRAIN_PER_SEC = 100 / 240; // empty in 4 minutes
export const HUNGER_DAMAGE_PER_SEC = 3; // health lost while starving
export const CAMPFIRE_HEAL_PER_SEC = 2.5;
export const CAMPFIRE_LIGHT_RADIUS = 190;
export const CAMPFIRE_REPEL_RADIUS = 205;
export const TORCH_LIGHT_RADIUS = 130;
export const SLEEP_HUNGER_COST = 30;
export const SLEEP_HEAL = 45;

export const BERRY_HUNGER = 25;
export const GATHER_SWING_TIME = 0.32;
export const SWING_COOLDOWN = 0.38;

// What each resource gives per hit, and how many hits it takes.
export const RESOURCE_DEFS = {
  tree:   { hits: 3, yield: { wood: 3 },  label: 'Pine' },
  rock:   { hits: 3, yield: { stone: 2 }, label: 'Stone' },
  bush:   { hits: 1, yield: { berry: 2 }, label: 'Berry bush' },
  fiber:  { hits: 1, yield: { fiber: 2 }, label: 'Flax' },
};

// Crafting recipes: key, name, cost, and what it does.
export const RECIPES = [
  { key: '1', id: 'torch',    name: 'Torch',    cost: { wood: 2, fiber: 1 }, kind: 'item',   desc: 'Light that follows you' },
  { key: '2', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, kind: 'place',  desc: 'Warmth, light, keeps wolves back' },
  { key: '3', id: 'shelter',  name: 'Shelter',  cost: { wood: 8, fiber: 4 }, kind: 'place',  desc: 'Sleep through the night' },
  { key: '4', id: 'spear',    name: 'Spear',    cost: { wood: 3, stone: 2 }, kind: 'item',   desc: 'Fight wolves: 2 hits' },
];
