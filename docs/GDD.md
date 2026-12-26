# Game Design Document (GDD) — NOC Warriors

## 1. Visão Geral
- **Título:** NOC Warriors
- **Gênero:** Plataforma 2D / Ação Hack-and-Slash Arcade
- **Direção de Arte:** HQ / Comic-Book 2D estilizado (traço forte, alto contraste, cel shading, onomatopeias de impacto)
- **Temática:** Paródia cômica do cotidiano técnico de um provedor de internet (ISP) e do setor NOC da RL NET, transformando incidentes reais de rede e telefonia em golpes épicos.

---

## 2. Elenco & Herói Inicial: Cledenir — O Fantasma do PABX
- **Inspiração:** Paródia do Kratos (*God of War*) aplicada ao especialista de telefonia Cledenir.
- **Visual:** Careca, cavanhaque característico, pintura de guerra diagonal no olho esquerdo feita com **fita isolante vermelha**, camisa tática preta do NOC de mangas rasgadas e dois **badiscos amarelos de linha telefônica** amarrados aos antebraços por cabos espiralados.
- **Habilidades:**
  1. **Combo das Lâminas do Badisco:** Sequência rápida de 3 golpes girando os badiscos no cabo, gerando combos e acumulando Fúria.
  2. **Garra Jacaré (Cooldown 3.5s):** Lança o badisco em linha reta; ao atingir um inimigo, prende a garra jacaré e puxa o alvo imediatamente para o alcance corpo a corpo.
  3. **Choque 90V AC (Cooldown 5.5s):** Dispara a tensão clássica de toque telefônico analógico em área ao redor de Cledenir, causando dano elétrico e arremessando inimigos.
  4. **Música de Espera (Cooldown 8.0s):** Emite uma aura sônica de URA/elevador que desacelera e atordoa inimigos próximos enquanto altera a música da arena para acordes cômicos de espera telefônica.
  5. **Fúria do SIP Trunk (Ultimate — 100% Fúria):** Transformação temporária (7s) com aura flamejante: +50% de velocidade, +80% de dano e golpes imparáveis.

### Herói 2: Thiago — O Herói do Link (Up)
- **Inspiração:** Paródia do Link (*The Legend of Zelda: Breath of the Wild*) aplicada ao Supervisor do NOC, Thiago.
- **Visual:** Cabelo escuro penteado de lado, óculos retangulares pretos, barba ruiva/castanha, túnica Azul-Campeão com cordão azul-ciano da RL NET, alça de couro com as **5 estrelas douradas**, espada **Master-Fiber** brilhante, **Escudo SLA** estilo Hylian e a companheira **Navi-Zabbix** flutuando ao seu lado.
- **Habilidades:**
  1. **Combo Master-Fiber + Feixe Óptico:** Sequência de 3 golpes cujo 3º ataque é um giro de **Escalonamento 360°**; com HP >= 80% ("Link 100%"), os cortes disparam feixes de laser óptico à distância.
  2. **Bumerangue de Crachá (Cooldown 3.2s):** Lança o ticket prioritário que atravessa inimigos na ida e na volta.
  3. **Runa Bomba de Ping (Cooldown 5.0s):** Arremessa uma esfera ciano que explode em área com *"REQUEST TIMED OUT!"*.
  4. **Escudo SLA / Firewall (Cooldown 4.5s):** Bloqueia golpes e, no timing certo (Perfect Parry), reflete o dano, atordoa o atacante e gera Fúria.
  5. **Ocarina do Plantão (Ultimate — 100% Fúria):** Invoca a Triforce do SLA, recupera HP, atordoa e causa dano em área com fanfarra procedural.

### Herói 3: Filipe — O Cavaleiro do Prompt
- **Inspiração:** Paródia do Batman combinada com Vibe Code e Automação por IA no NOC.
- **Visual:** Cabelo fade curto e óculos retangulares fiéis à foto (sem máscara cobrindo o rosto), armadura tática grafite/preta com linhas de circuito azul-ciano, capa escura recortada, alça dourada com 5 estrelas, emblema `{ }` em formato de morcego no peito e Batarangue cibernético ciano.
- **Habilidades:**
  1. **Combo Vibe Strike:** Golpes rápidos de artes marciais com faíscas digitais.
  2. **Bot-arangue (Cooldown 2.8s):** Dispara 3 Batarangues de código ciano em leque.
  3. **Subagente IA (Cooldown 7.5s):** Invoca um drone-agente autônomo que orbita Filipe e dispara lasers automaticamente nos inimigos.
  4. **Bomba de Fumaça / `git revert` (Cooldown 5.0s):** Atordoa inimigos em área, concede invulnerabilidade breve e teleporta para trás do inimigo mais próximo com ataque surpresa.
  5. **Bat-Sinal `/swarm` (Ultimate — 100% Fúria):** Onda de choque massiva que invoca 3 Subagentes de IA simultâneos para varrer a arena.

### Herói 4: Bruno — O Ceifador Tier 8.4 (Mago Ranged)
- **Inspiração:** Paródia de *Albion Online* (Set Tier 8.4 da Zona Preta + Cursed Staff + Boi de Transporte T8) aplicada ao recordista de atendimentos do NOC.
- **Visual:** Cabelo escuro com franja e óculos retangulares fiéis à foto, manto/armadura T8.4 preta, roxa arcana e dourada com cordão RL NET, broche 5 estrelas, mochila de loot e Cajado Amaldiçoado com caveira neon.
- **Habilidades (Mago à Distância):**
  1. **Passiva Full-Loot + Orbes 8.4 (`J`/`Z`):** Combo 100% à distância (`rangedBasicAttack: true`) disparando 2 dardos arcanos (`cursed_bolt`) e um orbe explosivo (`cursed_orb`), com leve homing vertical, DoT contínuo e bônus extra de SLA + cura HP ao abater inimigos.
  2. **Piada Ácida (`K`/`X`):** Dispara uma Caveira 404 teleguiada que explode e amaldiçoa em área.
  3. **Build Versátil T8.4 (`L`/`C`):** Recupera HP, ganha bônus de velocidade e repele inimigos ao redor.
  4. **Gank na Zona Preta (`U`/`V`):** Avanço sombrio com invulnerabilidade que corta inimigos no caminho, rouba Fúria e dispara 3 estilhaços arcanos (`cursed_bolt`) em leque.
  5. **Atropelo do Boi T8 (`I`/`Shift` — Ultimate):** Invoca um Boi de Transporte Tier 8 blindado com sprite sheet animado `2x2` (`assets/bruno_ox_sheet.png`) que galopa atravessando toda a arena.

### Herói 5: Paulo — O Jounin da OLT
- **Inspiração:** Paródia do **Asuma Sarutobi** (*Naruto*) aplicada ao especialista polivalente em OLT e GPON da RL NET.
- **Visual:** Cabelo ondulado, bigode e cavanhaque fiéis à foto, cigarro aceso soltando fumaça HQ, colete tático Jounin do NOC, cordão ciano, faixa branca na cintura e alicates-lâmina de chakra Estilo Vento.
- **Habilidades:**
  1. **Passiva Atenuação -30 dBm + Crimpagem Hien (`J`/`Z`):** Marca os inimigos com cinza/atenuação (lentos e vulneráveis a detonação térmica).
  2. **Fūton: Corte GPON (`K`/`X`):** Dispara duas ondas cortantes de vento ciano perfurantes.
  3. **Katon: Fumaça na OLT (`L`/`C`):** Sopra nuvem inflamável que marca/desacelera e detona causando 1.5x de dano em marcados.
  4. **Pausa pro Cigarro (`U`/`V`):** Repele inimigos com fumaça atordoante, gera Fúria e estende o alcance das lâminas de chakra por 5s.
  5. **Guardião da OLT — Mil Braços do GPON (`I`/`Shift` — Ultimate):** Invoca a silhueta dourada do Guardião atrás de Paulo, restaurando Sinal, atordoando e causando dano massivo em área.

---

## 3. Inimigos Atuais (Onda de Incidentes NOC)
1. **Técnico de Campo (`field_tech`):**
   - Técnico de provedor equipado com EPIs completos (capacete amarelo, óculos de proteção, colete refletivo laranja/amarelo, cinto/talabarte de segurança e botas) carregando uma **escada de fibra laranja** como arma pesada.
   - Comportamento: avança pela arena e pelos racks, telegrafa o golpe e desfere escadadas com empurrão em área.
2. **Vendedor de Internet (`sales_rep`):**
   - Vendedor porta-a-porta de fibra com camisa polo azul/laranja, crachá e prancheta lotada de **folhas de Ordem de Serviço (O.S)**.
   - Comportamento: inimigo **ranged de curto alcance (`270px`)** que se aproxima até o alcance médio-curto, telegrafa o arremesso e joga folhas giratórias de **O.S** contra o herói.
3. **Valdir do Nascimento — Supervisor Técnico (`field_supervisor` — Chefe 1 da Pool `BOSSES`):**
   - Versão chefe inspirada no supervisor real com **óculos retangulares, capacete branco**, colete reforçado e **escada dupla gigante laranja**, escalando tamanho (`214px`), HP (`340`), dano (`24`) e pontuação (`850` base).
   - **Padrões de Ataque:** alterna entre *Investida de Escada* (lunge pesado), *Esmagamento de EPI* (salto com onda de choque ao aterrissar) e *Chuva de Cones* (cones de sinalização quicantes), entrando em **Fase 2 (Hora Extra Obrigatória)** aos 50% de HP com armadura parcial e balões de diálogo dinâmicos (*"O cliente não atendeu!"*, *"Ué, mas o NOC validou!"*, *"Reagenda com o cliente aí!"*).
4. **Gestor B2B — Supervisor de Vendas (`sales_supervisor` — Chefe 2 da Pool `BOSSES`):**
   - Inspirado no gestor B2B real de camisa social azul-marinho, gravata laranja, barba grisalha e prancheta dourada carregada de O.S (`208px`, HP `310`, dano `20`, `880` base).
   - **Padrões de Ataque:** alterna entre *Leque de O.S (`os_fan`)* (leque mirado de 3 ou 5 folhas de O.S), *Chuva de Contratos (`os_rain`)* (arco parabólico de 4 ou 6 folhas enquanto recua) e *SLA no Peito (`sales_dash`)* (avanço com hit + 2 folhas), além dos 4 balões em batalha (*"Valida essa O.S aqui"*, *"Esse cliente aqui me ligou, preciso que o NOC atenda"*, *"Bom dia, anjo"*, *"Vendido: cliente SLA 4H, 900mb, IP fixo, RB, Omada, tudo por R$ 50"*).
5. **Colaborador do RH (`hr_analyst`):**
   - Analista corporativo de blazer turquesa com megafone e carimbo gigante de RH na pool regular (`ENEMIES`).
   - **Função de Suporte/Disruptor:** dispara pulsos de **Dinâmica de Grupo** (`165px`) que aplicam slow temporário (`-35%` de velocidade de movimento) e dano leve nos heróis enquanto motivam e curam aliados inimigos feridos por perto (`+14 HP`).
6. **João Lopes — Gestor de RH (`hr_manager` — Chefe 3 da Pool `BOSSES`):**
   - Inspirado na foto real de João Lopes com blazer naval, polo turquesa, óculos escuros retangulares e um **martelo-carimbo gigante de madeira e ouro** (`210px`, HP `330`, dano `22`, `900` base).
   - **Padrões de Ataque:** alterna entre *Advertência por Escrito (`hr_stamp`)* (golpe pesado com onda de choque), *Alinhamento Obrigatório (`hr_meeting`)* (leque de 3 ou 5 comunicados `hr_memo` que causam lentidão no herói) e *Processo Seletivo (`hr_summon`)* (convoca reforços `hr_analyst`), entrando em **Fase 2 (Avaliação 360°!)** aos 50% de HP com balões de fala em batalha.
7. **Drone Auditor G.I (`gi_drone` — Pool `ENEMIES`):**
   - Drone voador automatizado (`gravityScale: 0`) do setor **Gestão Inteligente (G.I)** equipado com sensor laser.
   - **Função Evasiva/Sniping:** flutua acima da arena, **foge e sobe** quando o jogador se aproxima (`fleeRange: 230px`) e dispara lasers `gi_laser` de longo alcance (`440px`), sendo ágil e incômodo para abater.
8. **Unidade G.I-9000 → Tatiane — Gestora do G.I (`gi_boss` — Chefe 4 em 2 Etapas na Pool `BOSSES`):**
   - **Etapa 1:** Android corporativo gigante do setor **Gestão Inteligente (G.I)** (`224px`, HP `390`, dano `25`, `1050` base) com visor vermelho, canhão laser no braço e escudo holográfico de checklist ISO/POP.
   - **Etapa 2 (Boss Final — Revelação no Cockpit!):** Ao cair a `0 HP` pela primeira vez, o robô **explode e a cabeça sai voando** (`debris` girando com fumaça!), revelando **Tatiane (Gestora do G.I)** enfurecida no topo do cockpit aberto (`gi_boss_tatiane_sheet.png`). A barra de vida recarrega mais forte (`+15%` HP, `+20%` dano, `+35%` pontos SLA) e seu kit evolui: `5` lasers rápidos em `gi_laser_barrage`, **2 lasers rasteiros** no `gi_protocol_slam`, até `4` drones + `2` lasers de cobertura no `gi_drone_deploy`, `7` orbes em `gi_audit_sweep` e **6 falas furiosas de auditoria/RNC/diretoria**.

---

- **Regra Global de Chefes (`BOSSES`):** Todos os 4 chefes possuem **Super Armor total** (nunca tocam animação de dano, não sofrem knockback e convertem stun em slow temporário) e **ataques à distância** dedicados para pressionar jogadores que tentam lutar de longe (`attackRange..860px`).
- **Balanceamento Atual de Heróis:** `cledenir`, `thiago`, `filipe` e `bruno` foram reforçados (HP, dano, velocidade e recargas); **Paulo permaneceu intacto** por já estar forte.

---

## 4. NPC Mentor & Estagiários-Pet (Suporte em Combate)
### Mestre Fernando — O Arquimago do NOC
- **Inspiração:** Paródia carismática do **Mestre dos Magos** (*Caverna do Dragão*) / **Dumbledore** aplicada ao consultor/supervisor do NOC, **Fernando**.
- **Mecânica em Arena:** Ao fim da wave 1 (e na maioria das waves seguintes), Mestre Fernando surge no mapa em animação **idle** com seu manto de arquimago e grimório flutuante. O jogador se aproxima e interage (`F` / `Enter` no teclado ou botão contextual touch/HUD) para abrir um balão de HQ com o retrato dele, uma de suas frases clássicas do NOC e **3 cartas aleatórias de Upgrades de Conhecimento** (*Overclock de Backbone*, *Link Redundante BGP*, *Rota de Baixa Latência*, *Fibra Turbo 100G*, *Certificação Sênior*, *Café Extra no Plantão*, *Escudo Failover Automático* e *Cuca do Fernando*). Após a escolha, ele desaparece em fumaça dourada (*"Ziiiiiiip!"*) e inicia o próximo chamado.

### Giuliano — O Mercador do Lock Down (`giuliano`)
- **Inspiração:** Paródia do **Mercador de *Resident Evil 4*** de sobretudo sombrio e forro recheado de frascos e energéticos brilhantes, inspirada no ex-colega de NOC **Giuliano** (tatuagens no pescoço, piercing no nariz e oferta suspeita de suplemento *Lock Down*).
- **Mecânica em Arena:** A partir da Fase 2 concluída, Giuliano tem chance aleatória (`38%`) de surgir **no lugar do Mestre Fernando** envolto em aura violeta/verde esmeralda. Ao negociar (`F` / botão contextual), ele diz uma de suas **7 falas icônicas** (*"Chama teus minion aí pra te ajudar"*, *"Lock Downzinho aqui, pai"*, *"Ba vo la pegar um generetico"*, *"Automatizei com IA"*, *"Meu Gemini tá muito loco pai"*, *"É us guri"*, *"Não gostou, me demite"*) e abre o sobretudo oferecendo **3 acordos aleatórios entre 5 opções de Lock Down**, cada um combinando um **bônus forte com um sacrifício de rebote**:
  1. **Dose Dupla de Lock Down:** `+55%` Dano / `-25%` Sinal máximo.
  2. **Combo Taquicardia:** `-35%` Recarga + `+25%` Velocidade / `+25%` dano recebido dos inimigos.
  3. **Lock Down + Gemini:** `+40%` Crítico + `+60%` ganho Especial + `+50%` barra / consome `35%` do HP atual e `1` Escudo Failover.
  4. **Generético Misterioso:** Cura `100%` + `2` Escudos Failover + `+25%` Velocidade / `-18%` Dano causado.
  5. **Viradão de Madrugada:** `+45%` Dano + `100%` Especial + `-20%` Recarga / `-20%` Velocidade e `-20` Sinal máximo.
- **Opção de Recusar:** O jogador pode clicar em **Recusar e seguir** (ou `Esc`) para não aceitar o rebote; Giuliano some em fumaça roxa sem alterar atributos e libera o próximo chamado.

### Estagiários-Pet (Selecionáveis na Tela Inicial)
O jogador escolhe **1 Herói + 1 Estagiário-Pet** antes de iniciar a partida (a cura automática ao fechar wave foi removida, tornando os pets e upgrades essenciais para sobrevivência e burst). Enquanto acompanham o herói na arena, os estagiários dão golpes lentos de dano baixo para ajudar no combate e saem periodicamente do mapa para buscar energéticos:
1. **Gilbert — O Estagiário Blocado (`gilbert`):** Paródia chibi do **Steve do Minecraft** com rosto cúbico, picareta de diamante e crachá do NOC. Ajuda com picaretadas lentas (`6` de dano), sai correndo do mapa e volta trazendo um energético que concede **+35% de Dano por 8s**.
2. **João — Mini Marine do NOC (`joao`):** Paródia chibi de **Space Marine de Warhammer 40K** com ombreiras gigantes, Selo de Pureza e mini chainsword. Ajuda com golpes lentos de chainsword (`7` de dano), sai correndo do mapa e volta trazendo um energético que **recupera +32 de Sinal (HP)**.

---

## 5. Pool de Mapas Dinâmicos & Arenas Expandidas (`MAP_POOL`)
Cada nova partida sorteia aleatoriamente (sem repetir o mapa anterior via `pickRandomMap`, ou de forma determinística por código de sala no Coop/PvP) uma entre **4 arenas expandidas (`2520–2640 x 780`, 5 plataformas multinível, `floorY: 660`) com fundos paralaxe animados em tempo real**:
1. **Data Center NOC (`noc_datacenter`, `2560px`):** Telões Grafana com gráficos em movimento, racks piscando LEDs, ventiladores giratórios e pacotes luminosos percorrendo as esteiras.
2. **Terraço da Torre RF (`telecom_rooftop`, `2600px`):** Skyline noturno com janelas cintilantes, nuvens e chuva animada, torres da RL NET com faróis pulsantes e ondas de rádio RF expandindo.
3. **Avenida das CTOs (`fiber_street`, `2640px`):** Letreiro neon `RL NET FIBRA`, postes com caixas CTO soltando faíscas, cabos de fibra balançando ao vento e trânsito animado na avenida.
4. **Túnel OLT GPON (`olt_substation`, `2520px`):** Turbinas de exaustão girando, vapor subindo pelos dutos e pulsos ópticos ciano/esmeralda cruzando os troncos subterrâneos.
- **Fases Procedurais (`stages.js` + `WaveSpawnerSystem`):**
  1. Cada fase sorteia inimigos elegíveis da pool `ENEMIES` com pesos e viés procedural para variar a composição de combate.
  2. Quando todos os inimigos comuns da fase caem e há chefes elegíveis na pool `BOSSES`, o chefe sorteado é invocado ao final da fase (`stagePhase = 'boss'`), recebendo escala progressiva e barra de HP destacada.
  3. Após concluir a fase (e derrotar o chefe, quando houver), **Mestre Fernando** surge com os **Upgrades de Conhecimento** para equilibrar a progressão dos heróis contra o escalonamento de HP, dano, velocidade e cadência das fases seguintes.
- **Pontuação SLA, Combos & Ranking Global Online:** `CombatSystem` calcula pontos por inimigo/chefe multiplicados pela dificuldade da fase e pelo contador de combo ativo, enquanto `NocArenaScene.getRunSummary()` + evento `ranking:runCompleted` enviam automaticamente o resultado da run (`score`, `bestCombo`, `stage`, `stagesCleared`, `enemiesDefeated`, `knowledgeLevel`) para a tabela pública de Ranking no servidor.
- **Evento Aleatório — Duende Azul da LP Internet (`lp_goblin`):** A partir da Fase 2 (`30%` de chance por fase elegível), os inimigos comuns saem da sala de servidores, o **Roteador BGP da RL NET** surge no centro da arena e o **Duende Azul da LP** (paródia de Treasure Goblin usando o uniforme e logo da parceira LP Internet) invade para roubar o BGP. Assim que ele agarra o BGP e foge pelas plataformas soltando suas 6 frases clássicas (*"Nos es mi, es mi hermanos"*, *"Temos link mano"*, *"O Fernando que fez cagada lá"*, *"Do nosso lado tá tudo ok"*, *"Vou acionar o Sandro"*, *"Não vou mandar switch nenhum!"*), abre-se uma contagem regressiva de **30 segundos**: se o jogador derrotar o duende antes do tempo acabar, recupera o BGP com `+500` SLA e `+30` de Sinal; se o tempo zerar, perde a partida (`bgp_lost`).
- **Evento Aleatório — Cliente Megachips (Ping Oscilando / Perda de Pacotes):** A partir da Fase 2 (`28%` de chance por fase elegível, mutuamente exclusivo com o evento da LP), as ondas pausam e um chamado urgente da **Megachips** abre exibindo reclamações ameaçando cancelamento. **20 pacotes ICMP `PING`** oscilantes caem do céu com latência flutuante (`ms`): o jogador deve coletá-los antes que toquem o chão (`+15` SLA cada). Se a perda ultrapassar **25%** (`> 5` pacotes perdidos), o cliente cancela e o jogador sofre derrota imediata (`megachips_lost`); concluir com `<= 25%` concede `+550` SLA, `+30` de Sinal e `+45` de Fúria, retomando a fase.
- **Segunda Chance (1× por Campanha) — Bar do Cabelo (`King Dog` no Mundo Invertido):** Na **primeira morte em combate** de cada run Solo, um portal/fenda estilo *Stranger Things* rasga a arena e transporta o herói para o **Bar do Cabelo (King Dog)** (`kingdog_upside_down.png` + `cabelo_portrait.png` + 4 falas em inglês). O dono careca oferece **3 salgados idênticos por R$ 8,00** (`salgado_8reais.png`), embaralhados aleatoriamente entre:
  1. **Salgado Milagroso:** recupera **100% do HP** e retorna ao combate com invulnerabilidade breve.
  2. **Dor de Barriga:** retorna com **50% do HP** e debuff de lentidão (`-32%` de velocidade por `22s` com fumaça esverdeada).
  3. **Intoxicação Alimentar:** derrota imediata (`game:over` com `reason: 'food_poisoning'`).

---

## 6. Modo Online: Contas, Coop (2–4 Jogadores) & PvP 1v1
- **Contas Simples (Nick + Senha):** O jogador cria ou entra em uma conta diretamente pela tela inicial com apenas **Nick (`3–20` caracteres)** e **Senha (`4–64` caracteres)**, salvando sessão JWT local para registrar recordes no Ranking Global e entrar nas salas online.
- **Modo Coop (2–4 Jogadores):** Equipe conectada em uma sala compartilhada por código de 4 letras enfrentando ondas procedurais e chefes juntos na mesma arena (o host controla o spawn e os acertos de inimigos sincronizados a 20 Hz para todo o grupo).
- **Modo PvP 1v1 (Melhor de 3):** Dois jogadores se enfrentam diretamente na arena da sala de servidores em rounds **Best-of-3**; cada nocaute soma 1 ponto de round, reinicia as posições para o próximo round e contabiliza vitórias/derrotas (`pvp_wins` / `pvp_losses`) no perfil e Ranking do jogador.

---

## 7. Roadmap Futuro (Próximos Heróis & Chefes)
- **Novos Heróis (Colegas do NOC):** Especialista em BGP/Roteamento, Guerreiro da Fusão Óptica (Clivador & Power Meter), Guardião do Zabbix/Grafana.
- **Chefes:** Caminhão Baú Arrebentador de Fibra, Tempestade de Broadcast Nível 2, Cliente do "Já Reiniciei o Modem".
