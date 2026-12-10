/**
 * @file voice.test.js
 * @description Verifies all 28 English neural voice MP3 assets, Menu & Battle
 * soundtrack MP3 files, VoiceManager event mapping/cooldown rules, and MusicSynth
 * track switching & ducking behavior.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { EventBus } from '../src/core/EventBus.js';
import { AudioEngine } from '../src/audio/AudioEngine.js';
import { VoiceManager } from '../src/audio/VoiceManager.js';
import { MusicSynth } from '../src/audio/MusicSynth.js';
import { VOICE_CLIPS, SELECT_VOICE_IDS, MUSIC_TRACKS } from '../src/data/voices.js';

test('All 28 voice MP3 clips and both Menu/Battle soundtrack MP3s exist and are non-empty', () => {
  assert.equal(Object.keys(VOICE_CLIPS).length, 28);
  assert.equal(SELECT_VOICE_IDS.length, 7);

  for (const [id, relPath] of Object.entries(VOICE_CLIPS)) {
    const absPath = path.resolve(relPath);
    assert.ok(fs.existsSync(absPath), `Missing voice clip file for ${id}: ${relPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 2000, `Voice clip ${id} is unexpectedly small (${stat.size} bytes)`);
  }

  for (const [trackId, relPath] of Object.entries(MUSIC_TRACKS)) {
    const absPath = path.resolve(relPath);
    assert.ok(fs.existsSync(absPath), `Missing music track ${trackId}: ${relPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 100000, `Music track ${trackId} is unexpectedly small (${stat.size} bytes)`);
  }
});

test('VoiceManager maps selection, battle skills, ultimates, pets, and mentor lines accurately', () => {
  const bus = new EventBus();
  const engine = new AudioEngine(bus);
  const vm = new VoiceManager(engine, bus);
  vm.battleCooldownMs = 0;

  bus.emit('ui:selectHero', { heroId: 'filipe' });
  assert.equal(vm.activeHeroId, 'filipe');
  assert.equal(vm.lastPlayedClipId, 'filipe_select');

  bus.emit('ui:selectPet', { petId: 'joao' });
  assert.equal(vm.activePetId, 'joao');
  assert.equal(vm.lastPlayedClipId, 'joao_select');

  bus.emit('ui:startGame');
  assert.equal(vm.lastPlayedClipId, 'filipe_battle');

  bus.emit('sfx:smokeBomb');
  assert.equal(vm.lastPlayedClipId, 'filipe_skill');

  bus.emit('sfx:batSwarm');
  assert.equal(vm.lastPlayedClipId, 'filipe_ult');

  bus.emit('sfx:petRun', { petId: 'gilbert' });
  assert.equal(vm.lastPlayedClipId, 'gilbert_leave');

  bus.emit('sfx:petDeliver', { petId: 'joao' });
  assert.equal(vm.lastPlayedClipId, 'joao_deliver');

  bus.emit('sfx:npcAppear');
  assert.equal(vm.lastPlayedClipId, 'fernando_appear');

  bus.emit('sfx:npcVanish');
  assert.equal(vm.lastPlayedClipId, 'fernando_vanish');

  vm.destroy();
  engine.destroy();
});

test('VoiceManager throttles rapid normal battle lines while high priority bypasses cooldown', () => {
  const bus = new EventBus();
  const engine = new AudioEngine(bus);
  const vm = new VoiceManager(engine, bus);

  const first = vm.play('cledenir_skill', { priority: 'normal', nowMs: 10000 });
  assert.equal(first, true);
  assert.equal(vm.lastPlayedClipId, 'cledenir_skill');

  const throttled = vm.play('thiago_skill', { priority: 'normal', nowMs: 11200 });
  assert.equal(throttled, false, 'Normal priority within 3.4s cooldown must be throttled');
  assert.equal(vm.lastPlayedClipId, 'cledenir_skill');

  const highBypass = vm.play('cledenir_ult', { priority: 'high', nowMs: 11500 });
  assert.equal(highBypass, true, 'High priority ultimate/select must bypass cooldown');
  assert.equal(vm.lastPlayedClipId, 'cledenir_ult');

  const afterCooldown = vm.play('paulo_skill', { priority: 'normal', nowMs: 15000 });
  assert.equal(afterCooldown, true, 'Normal priority after cooldown should play');
  assert.equal(vm.lastPlayedClipId, 'paulo_skill');

  vm.destroy();
  engine.destroy();
});

test('MusicSynth switches between menu and battle tracks and manages ducking cleanly', () => {
  const bus = new EventBus();
  const engine = new AudioEngine(bus);
  const music = new MusicSynth(engine, bus);

  music.playTrack('menu');
  assert.equal(music.isPlaying, true);
  assert.equal(music.currentTrack, 'menu');

  music.playTrack('battle', { restart: true });
  assert.equal(music.isPlaying, true);
  assert.equal(music.currentTrack, 'battle');

  bus.emit('music:duck', { source: 'voice', active: true });
  assert.equal(music.ducks.has('voice'), true);

  bus.emit('music:holdMode', { active: true });
  assert.equal(music.holdMode, true);
  assert.equal(music.ducks.has('hold'), true);

  bus.emit('music:holdMode', { active: false });
  assert.equal(music.holdMode, false);
  assert.equal(music.ducks.has('hold'), false);

  music.stop();
  assert.equal(music.isPlaying, false);
  assert.equal(music.currentTrack, null);
  assert.equal(music.ducks.size, 0);

  music.destroy();
  engine.destroy();
});
