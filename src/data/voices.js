/**
 * @file voices.js
 * @description Asset manifest mapping English neural character voice lines
 * and Menu/Battle soundtrack MP3 paths relative to project root.
 */

/**
 * Character voice-line clips keyed by clip ID.
 */
export const VOICE_CLIPS = {
  cledenir_select: './assets/voices/cledenir_select.mp3',
  cledenir_skill: './assets/voices/cledenir_skill.mp3',
  cledenir_ult: './assets/voices/cledenir_ult.mp3',
  cledenir_battle: './assets/voices/cledenir_battle.mp3',

  thiago_select: './assets/voices/thiago_select.mp3',
  thiago_skill: './assets/voices/thiago_skill.mp3',
  thiago_ult: './assets/voices/thiago_ult.mp3',
  thiago_battle: './assets/voices/thiago_battle.mp3',

  filipe_select: './assets/voices/filipe_select.mp3',
  filipe_skill: './assets/voices/filipe_skill.mp3',
  filipe_ult: './assets/voices/filipe_ult.mp3',
  filipe_battle: './assets/voices/filipe_battle.mp3',

  bruno_select: './assets/voices/bruno_select.mp3',
  bruno_skill: './assets/voices/bruno_skill.mp3',
  bruno_ult: './assets/voices/bruno_ult.mp3',
  bruno_battle: './assets/voices/bruno_battle.mp3',

  paulo_select: './assets/voices/paulo_select.mp3',
  paulo_skill: './assets/voices/paulo_skill.mp3',
  paulo_ult: './assets/voices/paulo_ult.mp3',
  paulo_battle: './assets/voices/paulo_battle.mp3',

  gilbert_select: './assets/voices/gilbert_select.mp3',
  gilbert_leave: './assets/voices/gilbert_leave.mp3',
  gilbert_deliver: './assets/voices/gilbert_deliver.mp3',

  joao_select: './assets/voices/joao_select.mp3',
  joao_leave: './assets/voices/joao_leave.mp3',
  joao_deliver: './assets/voices/joao_deliver.mp3',

  fernando_appear: './assets/voices/fernando_appear.mp3',
  fernando_vanish: './assets/voices/fernando_vanish.mp3',

  cabelo_offer: './assets/voices/cabelo_offer.mp3',
  cabelo_full: './assets/voices/cabelo_full.mp3',
  cabelo_sick: './assets/voices/cabelo_sick.mp3',
  cabelo_dead: './assets/voices/cabelo_dead.mp3'
};

/**
 * Lightweight selection clips preloaded on Title Screen startup.
 */
export const SELECT_VOICE_IDS = [
  'cledenir_select',
  'thiago_select',
  'filipe_select',
  'bruno_select',
  'paulo_select',
  'gilbert_select',
  'joao_select'
];

/**
 * Official soundtrack MP3 paths for Title/Menu and Battle loops.
 */
export const MUSIC_TRACKS = {
  menu: './assets/music/menu_theme.mp3',
  battle: './assets/music/battle_theme.mp3'
};
