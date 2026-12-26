/**
 * @file ModalController.js
 * @description Manages Title, Pause, Settings, Game Over modal transitions,
 * Hero Selection showcase switching, language selection, audio sliders,
 * and touch-control override toggles.
 */

import { HEROES } from '../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../data/pets.js';

/**
 * Coordinates modal screen navigation and hero selection without gameplay logic.
 */
export class ModalController {
  /**
   * @param {object} deps - UI controller dependencies.
   * @param {import('../core/EventBus.js').EventBus} deps.eventBus
   * @param {import('../i18n/I18nManager.js').I18nManager} deps.i18n
   * @param {import('../audio/AudioEngine.js').AudioEngine} deps.audioEngine
   * @param {import('../core/ViewportManager.js').ViewportManager} deps.viewport
   * @param {import('../net/OnlineClient.js').OnlineClient | null} [deps.onlineClient]
   */
  constructor({ eventBus, i18n, audioEngine, viewport, onlineClient = null }) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.audioEngine = audioEngine;
    this.viewport = viewport;
    this.onlineClient = onlineClient;

    this.modals = {
      title: document.getElementById('modal-title'),
      pause: document.getElementById('modal-pause'),
      settings: document.getElementById('modal-settings'),
      keybinds: document.getElementById('modal-keybinds'),
      gameover: document.getElementById('modal-gameover'),
      mentor: document.getElementById('modal-mentor'),
      auth: document.getElementById('modal-auth'),
      online: document.getElementById('modal-online'),
      pvpResult: document.getElementById('modal-pvp-result')
    };

    this.selectedHeroId = 'cledenir';
    this.selectedPetId = DEFAULT_PET_ID;
    this.returnModal = 'title';
    this.authMode = 'login';
    this.onlineTab = 'coop';
    /** @type {object | null} Active mentor dialogue payload for locale refreshes & key shortcuts */
    this._activeMentorData = null;

    this._bindButtons();
    this._bindHeroPicker();
    this._bindPetPicker();
    this._bindSettingsInputs();
    this._bindMentorKeys();
    this._bindOnlineModals();
    this._refreshHeroShowcase();
    this._refreshPetShowcase();
    this._refreshAuthView();
    this._refreshOnlineTabView();

    this.eventBus.on('i18n:changed', () => {
      this._refreshHeroShowcase();
      this._refreshPetShowcase();
      this._refreshAuthView();
      this._refreshOnlineTabView();
      if (this._activeMentorData && !this.modals.mentor?.classList.contains('hidden')) {
        this.showMentorDialogue(this._activeMentorData);
      }
    });

    this.eventBus.on('net:authChanged', () => this._refreshAuthView());
    this.eventBus.on('net:roomUpdated', ({ room }) => this._refreshWaitingRoom(room));
    this.eventBus.on('net:rankingUpdated', ({ leaderboard }) =>
      this._renderLeaderboard(leaderboard)
    );
    this.eventBus.on('net:roomsListed', ({ rooms }) => this._renderOpenRooms(rooms));
    this.eventBus.on('net:error', ({ error }) => this._showOnlineFeedback(error));
  }

  /**
   * Display a single modal overlay (`'title' | 'pause' | 'settings' | 'gameover' | 'none'`).
   * @param {string} name - Target modal key or 'none' during active gameplay.
   */
  show(name) {
    for (const [key, el] of Object.entries(this.modals)) {
      el?.classList.toggle('hidden', key !== name);
    }
  }

  /**
   * Populate and show the Game Over stats modal.
   * @param {{ wave: number, score: number, bestCombo: number, reason?: string }} stats - Run summary.
   */
  showGameOver({ wave, score, bestCombo, reason }) {
    const subEl = document.getElementById('go-subtitle');
    const wEl = document.getElementById('go-wave');
    const sEl = document.getElementById('go-score');
    const cEl = document.getElementById('go-combo');
    if (subEl) {
      subEl.textContent = this.i18n.t(
        reason === 'bgp_lost'
          ? 'lpEvent.gameOverSubtitle'
          : reason === 'megachips_lost'
            ? 'megachipsEvent.gameOverSubtitle'
            : reason === 'food_poisoning'
              ? 'cabelo.gameOverSubtitle'
              : 'modals.gameOverSubtitle'
      );
    }
    if (wEl) wEl.textContent = String(Math.max(1, wave));
    if (sEl) sEl.textContent = String(score);
    if (cEl) cEl.textContent = `${bestCombo}x`;
    this.show('gameover');
  }

  /**
   * Populate and show Mestre Fernando's or Giuliano Merchant's dialogue with 3 cards.
   * @param {{ npcId?: string, waveCleared: number, quoteKey: string, upgrades: Array<object>, canDecline?: boolean }} payload
   */
  showMentorDialogue(payload) {
    this._activeMentorData = payload;
    const isGiuliano = payload.npcId === 'giuliano';
    const cardEl = document.getElementById('mentor-card');
    const portraitEl = document.getElementById('mentor-portrait');
    const nameEl = document.getElementById('mentor-name');
    const epithetEl = document.getElementById('mentor-epithet');
    const chooseTitleEl = document.getElementById('mentor-choose-title');
    const waveBadge = document.getElementById('mentor-wave-badge');
    const quoteEl = document.getElementById('mentor-quote');
    const grid = document.getElementById('mentor-upgrade-list');
    const actionsEl = document.getElementById('mentor-actions');

    cardEl?.classList.toggle('is-giuliano', isGiuliano);
    if (portraitEl) {
      portraitEl.src = isGiuliano
        ? './assets/giuliano_portrait.png'
        : './assets/fernando_portrait.png';
      portraitEl.alt = this.i18n.t(isGiuliano ? 'giuliano.name' : 'mentor.name');
    }
    if (nameEl) nameEl.textContent = this.i18n.t(isGiuliano ? 'giuliano.name' : 'mentor.name');
    if (epithetEl) {
      epithetEl.textContent = this.i18n.t(isGiuliano ? 'giuliano.epithet' : 'mentor.epithet');
    }
    if (chooseTitleEl) {
      chooseTitleEl.textContent = this.i18n.t(
        isGiuliano ? 'giuliano.chooseTitle' : 'mentor.chooseTitle'
      );
    }

    if (waveBadge) {
      waveBadge.textContent = this.i18n.t('mentor.waveTag', {
        wave: payload.waveCleared ?? 1
      });
    }
    if (quoteEl) {
      quoteEl.textContent = `"${this.i18n.t(payload.quoteKey)}"`;
    }

    if (grid) {
      grid.innerHTML = '';
      (payload.upgrades ?? []).forEach((u, index) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `upgrade-card rarity-${u.rarity ?? 'common'}`;
        card.setAttribute('data-upgrade-id', u.id);

        const hint = document.createElement('span');
        hint.className = 'upgrade-key-hint';
        hint.textContent = String(index + 1);

        const icon = document.createElement('span');
        icon.className = 'upgrade-icon';
        icon.textContent = u.icon ?? '★';

        const body = document.createElement('div');
        body.className = 'upgrade-card-body';

        const rarity = document.createElement('span');
        rarity.className = 'upgrade-rarity';
        rarity.textContent = this.i18n.t(`mentor.rarity.${u.rarity ?? 'common'}`);

        const title = document.createElement('span');
        title.className = 'upgrade-title';
        title.textContent = this.i18n.t(u.titleKey);

        body.append(rarity, title);

        if (u.benefitKey && u.sacrificeKey) {
          const benefit = document.createElement('p');
          benefit.className = 'deal-benefit';
          benefit.textContent = `▲ ${this.i18n.t(u.benefitKey)}`;
          const sacrifice = document.createElement('p');
          sacrifice.className = 'deal-sacrifice';
          sacrifice.textContent = `▼ ${this.i18n.t(u.sacrificeKey)}`;
          body.append(benefit, sacrifice);
        } else {
          const desc = document.createElement('p');
          desc.className = 'upgrade-desc';
          desc.textContent = this.i18n.t(u.descKey);
          body.append(desc);
        }

        card.append(hint, icon, body);

        card.addEventListener('click', () => this._chooseMentorUpgrade(u.id));
        grid.appendChild(card);
      });
    }

    actionsEl?.classList.toggle('hidden', !payload.canDecline);

    this.show('mentor');
  }

  /**
   * Dispatch chosen upgrade and close mentor modal.
   * @param {string} upgradeId - Selected upgrade identifier.
   */
  _chooseMentorUpgrade(upgradeId) {
    this._activeMentorData = null;
    this.eventBus.emit('input:gesture');
    this.eventBus.emit('sfx:uiClick');
    this.eventBus.emit('ui:pickUpgrade', { upgradeId });
  }

  /**
   * Support desktop 1/2/3 number hotkeys and optional Escape decline in NPC dialogue.
   */
  _bindMentorKeys() {
    document.getElementById('btn-mentor-decline')?.addEventListener('click', () => {
      if (this._activeMentorData?.canDecline) {
        this._chooseMentorUpgrade('decline_deal');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this._activeMentorData || this.modals.mentor?.classList.contains('hidden')) {
        return;
      }
      if (e.key === 'Escape' && this._activeMentorData.canDecline) {
        e.preventDefault();
        this._chooseMentorUpgrade('decline_deal');
        return;
      }
      const idx = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      const chosen = idx >= 0 ? this._activeMentorData.upgrades?.[idx] : null;
      if (chosen) {
        e.preventDefault();
        this._chooseMentorUpgrade(chosen.id);
      }
    });
  }

  /**
   * Bind Hero Selection cards on the Title Screen.
   */
  _bindHeroPicker() {
    const cards = document.querySelectorAll('[data-select-hero]');
    for (const card of cards) {
      card.addEventListener('click', () => {
        const heroId = card.getAttribute('data-select-hero');
        if (!heroId || !HEROES[heroId]) return;
        this.selectedHeroId = heroId;
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('sfx:uiClick');
        this._refreshHeroShowcase();
        this.eventBus.emit('ui:selectHero', { heroId });
      });
    }
  }

  /**
   * Sync Title Screen hero portrait, name, epithet, bio, and active card border.
   */
  _refreshHeroShowcase() {
    const cfg = HEROES[this.selectedHeroId] ?? HEROES.cledenir;
    const imgEl = document.getElementById('title-hero-img');
    const nameEl = document.getElementById('title-hero-name');
    const epEl = document.getElementById('title-hero-epithet');
    const bioEl = document.getElementById('title-hero-bio');

    if (imgEl) {
      imgEl.src = `./assets/${cfg.portraitKey}.png`;
      imgEl.alt = this.i18n.t(`heroes.${cfg.id}.name`);
    }
    if (nameEl) nameEl.textContent = this.i18n.t(`heroes.${cfg.id}.name`);
    if (epEl) epEl.textContent = this.i18n.t(`heroes.${cfg.id}.epithet`);
    if (bioEl) bioEl.textContent = this.i18n.t(`heroes.${cfg.id}.bio`);

    for (const card of document.querySelectorAll('[data-select-hero]')) {
      card.classList.toggle(
        'is-selected',
        card.getAttribute('data-select-hero') === cfg.id
      );
    }
  }

  /**
   * Bind Intern Pet selection cards on the Title Screen.
   */
  _bindPetPicker() {
    const cards = document.querySelectorAll('[data-select-pet]');
    for (const card of cards) {
      card.addEventListener('click', () => {
        const petId = card.getAttribute('data-select-pet');
        if (!petId || !PETS[petId]) return;
        this.selectedPetId = petId;
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('sfx:uiClick');
        this._refreshPetShowcase();
        this.eventBus.emit('ui:selectPet', { petId });
      });
    }
  }

  /**
   * Sync Title Screen pet badge portrait, name, epithet, perk, and active card border.
   */
  _refreshPetShowcase() {
    const cfg = PETS[this.selectedPetId] ?? PETS[DEFAULT_PET_ID];
    const imgEl = document.getElementById('title-pet-img');
    const nameEl = document.getElementById('title-pet-name');
    const epEl = document.getElementById('title-pet-epithet');
    const perkEl = document.getElementById('title-pet-perk');

    if (imgEl) {
      imgEl.src = `./assets/${cfg.portraitKey}.png`;
      imgEl.alt = this.i18n.t(cfg.nameKey);
    }
    if (nameEl) nameEl.textContent = this.i18n.t(cfg.nameKey);
    if (epEl) epEl.textContent = this.i18n.t(cfg.epithetKey);
    if (perkEl) perkEl.textContent = this.i18n.t(cfg.perkKey);

    for (const card of document.querySelectorAll('[data-select-pet]')) {
      card.classList.toggle(
        'is-selected',
        card.getAttribute('data-select-pet') === cfg.id
      );
    }
  }

  /**
   * Wire modal navigation buttons to EventBus UI intents.
   */
  _bindButtons() {
    const click = (id, fn) => {
      document.getElementById(id)?.addEventListener('click', () => {
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('sfx:uiClick');
        fn();
      });
    };

    click('btn-play', () => this.eventBus.emit('ui:startGame'));
    click('btn-resume', () => this.eventBus.emit('ui:resumeGame'));
    click('btn-pause-restart', () => this.eventBus.emit('ui:restartGame'));
    click('btn-go-restart', () => this.eventBus.emit('ui:restartGame'));
    click('btn-pause-menu', () => this.eventBus.emit('ui:mainMenu'));
    click('btn-go-menu', () => this.eventBus.emit('ui:mainMenu'));
    click('btn-hud-pause', () => this.eventBus.emit('ui:pauseGame'));

    click('btn-open-settings', () => {
      this.returnModal = 'title';
      this.show('settings');
    });
    click('btn-pause-settings', () => {
      this.returnModal = 'pause';
      this.show('settings');
    });
    click('btn-hud-settings', () => {
      this.eventBus.emit('ui:pauseGame');
      this.returnModal = 'pause';
      this.show('settings');
    });
    click('btn-close-settings', () => {
      this.show(this.returnModal);
    });
  }

  /**
   * Populate and display the PvP Match End result overlay.
   */
  showPvpResult(payload) {
    const titleEl = document.getElementById('pvp-result-title');
    const subEl = document.getElementById('pvp-result-subtitle');
    const remEl = document.getElementById('btn-pvp-rematch');
    const isWinner =
      this.onlineClient?.user && payload.winnerUserId === this.onlineClient.user.id;

    if (titleEl) {
      titleEl.textContent = this.i18n.t(isWinner ? 'pvp.victory' : 'pvp.defeat');
    }
    if (subEl) {
      subEl.textContent = this.i18n.t('pvp.winnerSummary', {
        winner: payload.winnerNick || '-',
        loser: payload.loserNick || '-'
      });
    }
    if (remEl) {
      remEl.classList.toggle('hidden', payload.reason === 'disconnect');
    }
    this.show('pvpResult');
  }

  /**
   * Wire Account (Nick + Password), Online Coop/PvP Lobby, and Ranking UI controls.
   */
  _bindOnlineModals() {
    document.getElementById('btn-open-auth')?.addEventListener('click', () => {
      this.returnModal = 'title';
      this._clearFeedback('auth-feedback');
      this._refreshAuthView();
      this.show('auth');
    });

    document.getElementById('btn-online-account')?.addEventListener('click', () => {
      this.returnModal = 'online';
      this._clearFeedback('auth-feedback');
      this._refreshAuthView();
      this.show('auth');
    });

    document.getElementById('btn-close-auth')?.addEventListener('click', () => {
      this.show(this.returnModal);
    });
    document.getElementById('btn-close-auth-in')?.addEventListener('click', () => {
      this.show(this.returnModal);
    });

    document.getElementById('btn-open-online')?.addEventListener('click', () => {
      this._clearFeedback('online-feedback');
      this._refreshOnlineTabView();
      this.show('online');
      this.onlineClient?.fetchRooms().catch(() => {});
      this.onlineClient?.fetchRanking().catch(() => {});
    });

    document.getElementById('btn-close-online')?.addEventListener('click', () => {
      this.show('title');
    });

    const tabLogin = document.getElementById('tab-auth-login');
    const tabReg = document.getElementById('tab-auth-register');
    const submitBtn = document.getElementById('btn-auth-submit');

    const setAuthMode = (mode) => {
      this.authMode = mode;
      tabLogin?.classList.toggle('is-active', mode === 'login');
      tabReg?.classList.toggle('is-active', mode === 'register');
      if (submitBtn) {
        submitBtn.textContent = this.i18n.t(
          mode === 'register' ? 'auth.submitRegister' : 'auth.submitLogin'
        );
      }
      this._clearFeedback('auth-feedback');
    };

    tabLogin?.addEventListener('click', () => setAuthMode('login'));
    tabReg?.addEventListener('click', () => setAuthMode('register'));

    document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!this.onlineClient) return;
      const nick = document.getElementById('input-auth-nick')?.value?.trim() || '';
      const password = document.getElementById('input-auth-password')?.value || '';
      this._clearFeedback('auth-feedback');
      try {
        if (this.authMode === 'register') {
          await this.onlineClient.register(nick, password);
        } else {
          await this.onlineClient.login(nick, password);
        }
        this._refreshAuthView();
        this.show(this.returnModal);
      } catch (err) {
        this._showFeedback(
          'auth-feedback',
          this.i18n.t(`online.err_${err.code || 'generic'}`)
        );
      }
    });

    document.getElementById('btn-auth-logout')?.addEventListener('click', () => {
      this.onlineClient?.logout();
      this._refreshAuthView();
    });

    for (const tabBtn of document.querySelectorAll('[data-online-tab]')) {
      tabBtn.addEventListener('click', () => {
        this.onlineTab = tabBtn.getAttribute('data-online-tab') || 'coop';
        this._clearFeedback('online-feedback');
        this._refreshOnlineTabView();
        if (this.onlineTab === 'ranking') {
          this.onlineClient?.fetchRanking().catch(() => {});
        } else {
          this.onlineClient?.fetchRooms().catch(() => {});
        }
      });
    }

    document.getElementById('btn-create-room')?.addEventListener('click', async () => {
      if (!this.onlineClient?.user) {
        this.returnModal = 'online';
        this.show('auth');
        return;
      }
      this._clearFeedback('online-feedback');
      try {
        const mode = this.onlineTab === 'pvp' ? 'pvp' : 'coop';
        await this.onlineClient.createRoom(mode, this.selectedHeroId, this.selectedPetId);
      } catch (err) {
        this._showOnlineFeedback(err.code || err.message);
      }
    });

    document.getElementById('btn-join-room')?.addEventListener('click', async () => {
      if (!this.onlineClient?.user) {
        this.returnModal = 'online';
        this.show('auth');
        return;
      }
      const code = document.getElementById('input-room-code')?.value?.trim().toUpperCase();
      if (!code) return;
      this._clearFeedback('online-feedback');
      try {
        await this.onlineClient.joinRoom(code, this.selectedHeroId, this.selectedPetId);
      } catch (err) {
        this._showOnlineFeedback(err.code || err.message);
      }
    });

    document.getElementById('btn-refresh-rooms')?.addEventListener('click', () => {
      this.onlineClient?.fetchRooms().catch(() => {});
    });
    document.getElementById('btn-refresh-ranking')?.addEventListener('click', () => {
      this.onlineClient?.fetchRanking().catch(() => {});
    });
    document.getElementById('btn-start-match')?.addEventListener('click', () => {
      this.onlineClient?.startMatch();
    });
    document.getElementById('btn-leave-room')?.addEventListener('click', () => {
      this.onlineClient?.leaveRoom();
    });

    document.getElementById('btn-pvp-rematch')?.addEventListener('click', () => {
      this.eventBus.emit('net:outPvpRematch', {});
    });
    document.getElementById('btn-pvp-menu')?.addEventListener('click', () => {
      this.eventBus.emit('ui:mainMenu');
    });
  }

  _clearFeedback(elId) {
    const el = document.getElementById(elId);
    if (el) {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  _showFeedback(elId, msg) {
    const el = document.getElementById(elId);
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  _showOnlineFeedback(code) {
    this._showFeedback('online-feedback', this.i18n.t(`online.err_${code || 'generic'}`));
  }

  _refreshAuthView() {
    const user = this.onlineClient?.user;
    const labelText = user ? `👤 ${user.nick}` : this.i18n.t('auth.pillSignIn');
    for (const [btnId, spanId] of [
      ['btn-open-auth', 'auth-pill-label'],
      ['btn-online-account', 'online-account-label']
    ]) {
      const btn = document.getElementById(btnId);
      const span = document.getElementById(spanId);
      btn?.classList.toggle('is-signed-in', Boolean(user));
      if (span) span.textContent = labelText;
    }

    document.getElementById('auth-logged-out-view')?.classList.toggle('hidden', Boolean(user));
    document.getElementById('auth-logged-in-view')?.classList.toggle('hidden', !user);
    if (user) {
      const nEl = document.getElementById('profile-nick');
      const sEl = document.getElementById('profile-best-score');
      const stEl = document.getElementById('profile-best-stage');
      const pEl = document.getElementById('profile-pvp-record');
      if (nEl) nEl.textContent = user.nick;
      if (sEl) sEl.textContent = String(user.bestScore ?? 0);
      if (stEl) stEl.textContent = String(user.bestStage ?? 0);
      if (pEl) pEl.textContent = `${user.pvpWins ?? 0}V / ${user.pvpLosses ?? 0}D`;
    }
  }

  _refreshOnlineTabView() {
    for (const btn of document.querySelectorAll('[data-online-tab]')) {
      btn.classList.toggle('is-active', btn.getAttribute('data-online-tab') === this.onlineTab);
    }
    const isRanking = this.onlineTab === 'ranking';
    document.getElementById('online-rooms-pane')?.classList.toggle('hidden', isRanking);
    document.getElementById('online-ranking-pane')?.classList.toggle('hidden', !isRanking);

    const descEl = document.getElementById('online-mode-desc');
    if (descEl) {
      descEl.textContent = this.i18n.t(
        this.onlineTab === 'pvp' ? 'online.pvpDesc' : 'online.coopDesc'
      );
    }
    this._renderOpenRooms(this.onlineClient?.openRooms || []);
  }

  _refreshWaitingRoom(room) {
    const noRoom = document.getElementById('online-no-room-controls');
    const waiting = document.getElementById('online-waiting-room');
    noRoom?.classList.toggle('hidden', Boolean(room));
    waiting?.classList.toggle('hidden', !room);
    if (!room) return;

    const codeEl = document.getElementById('waiting-room-code');
    const modeEl = document.getElementById('waiting-room-mode');
    const listEl = document.getElementById('waiting-room-players');
    const startBtn = document.getElementById('btn-start-match');

    if (codeEl) codeEl.textContent = room.code;
    if (modeEl) modeEl.textContent = String(room.mode || 'coop').toUpperCase();
    if (listEl) {
      listEl.innerHTML = '';
      for (const p of room.players || []) {
        const row = document.createElement('div');
        row.className = 'waiting-player-row';
        const left = document.createElement('strong');
        left.textContent = p.userId === room.hostUserId ? `★ ${p.nick}` : p.nick;
        const right = document.createElement('span');
        right.textContent = `${this.i18n.t(`heroes.${p.heroId}.name`)} + ${this.i18n.t(`pets.${p.petId}.name`)}`;
        row.append(left, right);
        listEl.appendChild(row);
      }
    }
    if (startBtn) {
      const isHost = room.hostUserId === this.onlineClient?.user?.id;
      startBtn.classList.toggle('hidden', !isHost);
    }
  }

  _renderOpenRooms(rooms) {
    const listEl = document.getElementById('online-rooms-list');
    if (!listEl) return;
    listEl.innerHTML = '';
    const filtered = (rooms || []).filter((r) => r.mode === this.onlineTab);
    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'online-subtitle';
      empty.textContent = this.i18n.t('online.noOpenRooms');
      listEl.appendChild(empty);
      return;
    }
    for (const r of filtered) {
      const row = document.createElement('div');
      row.className = 'online-room-row';
      const info = document.createElement('span');
      const hostNick = r.players?.[0]?.nick || '-';
      info.textContent = `[${r.code}] ${hostNick} (${r.players?.length || 1}/${r.maxPlayers})`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'comic-btn comic-btn-accent';
      btn.textContent = this.i18n.t('online.joinRoom');
      btn.addEventListener('click', async () => {
        if (!this.onlineClient?.user) {
          this.returnModal = 'online';
          this.show('auth');
          return;
        }
        try {
          await this.onlineClient.joinRoom(r.code, this.selectedHeroId, this.selectedPetId);
        } catch (err) {
          this._showOnlineFeedback(err.code || err.message);
        }
      });
      row.append(info, btn);
      listEl.appendChild(row);
    }
  }

  _renderLeaderboard(rows) {
    const tbody = document.getElementById('ranking-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!rows || rows.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.textContent = this.i18n.t('online.noRankingYet');
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    for (const r of rows) {
      const tr = document.createElement('tr');
      const cells = [
        `#${r.rank}`,
        r.nick,
        String(r.bestScore ?? 0),
        `#${r.bestStage ?? 1}`,
        `${r.pvpWins ?? 0}/${r.pvpLosses ?? 0}`
      ];
      for (const val of cells) {
        const td = document.createElement('td');
        td.textContent = val;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
  }

  /**
   * Initialize and bind Settings modal controls (locale, audio sliders, touch toggle).
   */
  _bindSettingsInputs() {
    const langSelect = document.getElementById('select-language');
    if (langSelect) {
      langSelect.value = this.i18n.locale;
      langSelect.addEventListener('change', (e) => {
        this.i18n.setLocale(e.target.value);
      });
    }

    const vols = this.audioEngine.getVolumes();
    const bindSlider = (id, channel, initial) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = String(Math.round(initial * 100));
      el.addEventListener('input', (e) => {
        this.audioEngine.setVolume(channel, Number(e.target.value) / 100);
      });
    };

    bindSlider('range-master', 'master', vols.master);
    bindSlider('range-sfx', 'sfx', vols.sfx);
    bindSlider('range-music', 'music', vols.music);

    const chkTouch = document.getElementById('chk-force-touch');
    if (chkTouch) {
      chkTouch.addEventListener('change', (e) => {
        this.viewport.setForceTouch(e.target.checked);
      });
    }
  }
}
