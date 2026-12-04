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

---

## 3. Inimigos Atuais (Onda de Incidentes NOC)
1. **Botnet DDoS (`botnet_ddos`):**
   - Criatura ágil de pacotes corrompidos com garras RJ45.
   - Comportamento: persegue rapidamente e dá investidas curtas após rápido telegrafo.
2. **Loop de Switch (`switch_loop`):**
   - Golem pesado feito de switches empilhados e patch cords em curto com LEDs de alarme LOS.
   - Comportamento: lento, alta vida, ataque telegrafado com esmagamento de cabos em área.

---

## 4. Arena Atual: Sala de Servidores do NOC (RL NET)
- Espaço `1600x760` com piso principal e 3 plataformas de racks de servidores (plataformas *one-way* atravessáveis por baixo e com drop-through).
- Sistema de ondas progressivas (`WaveSpawnerSystem`): cada onda representa um novo chamado crítico de incidente, aumentando contagem e variedade de inimigos.

---

## 5. Roadmap Futuro (Próximos Heróis & Chefes)
- **Novos Heróis (Colegas do NOC):** Especialista em BGP/Roteamento, Guerreiro da Fusão Óptica (Clivador & Power Meter), Guardião do Zabbix/Grafana.
- **Chefes:** Caminhão Baú Arrebentador de Fibra, Tempestade de Broadcast Nível 2, Cliente do "Já Reiniciei o Modem".
