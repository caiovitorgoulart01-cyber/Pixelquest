import type {
  ActiveDialogue,
  ActivePuzzleModal,
  DialogueNode,
  HeroTrait,
  PlayerState,
  PuzzleId,
  StoryState,
} from '../types/game';

export const TRAIT_META: Record<
  HeroTrait,
  { label: string; desc: string; colorClass: string }
> = {
  valor: {
    label: 'Valor',
    desc: 'Coragem frontal, honra marcial e liderança direta.',
    colorClass: 'text-amber-300',
  },
  astucia: {
    label: 'Astúcia',
    desc: 'Investigação minuciosa, raciocínio estratégico e segredos.',
    colorClass: 'text-sky-300',
  },
  compaixao: {
    label: 'Compaixão',
    desc: 'Empatia pelos sobreviventes e proteção dos inocentes.',
    colorClass: 'text-emerald-300',
  },
};

export function createInitialStory(): StoryState {
  return {
    act: 1,
    fragments: {
      emerald: false,
      sapphire: false,
      ruby: false,
    },
    flags: [],
    traits: {
      valor: 0,
      astucia: 0,
      compaixao: 0,
    },
    clues: [],
    puzzlesSolved: [],
    bestiary: {},
    journal: [
      {
        id: 'prologue',
        title: 'Ato I: O Eclipse de Thaisgard',
        text: 'A Coroa de Solstício desapareceu há 12 anos e os monstros voltaram a cercar a Vila. Investigue o Arquivo Real, fale com o Capitão Aldric e desvende o mistério por trás dos 3 Fragmentos.',
      },
    ],
  };
}

export function countFragments(story: StoryState): number {
  return (
    (story.fragments.emerald ? 1 : 0) +
    (story.fragments.sapphire ? 1 : 0) +
    (story.fragments.ruby ? 1 : 0)
  );
}

export function getDominantTrait(story: StoryState): HeroTrait | null {
  const { valor, astucia, compaixao } = story.traits;
  const max = Math.max(valor, astucia, compaixao);
  if (max <= 0) return null;
  if (astucia >= valor && astucia >= compaixao) return 'astucia';
  if (compaixao >= valor && compaixao >= astucia) return 'compaixao';
  return 'valor';
}

export function getCurrentQuestObjective(story: StoryState): {
  actLabel: string;
  title: string;
  targetZone: string;
  hint: string;
} {
  if (story.endingTitle) {
    return {
      actLabel: 'EPÍLOGO',
      title: `Lenda Concluída: ${story.endingTitle}`,
      targetZone: 'Mundo Aberto',
      hint: 'Continue explorando as 8 regiões, caçando monstros raros e completando o Bestiário!',
    };
  }

  const frags = countFragments(story);
  const cluesCount = story.clues.length;

  if (!story.flags.includes('met_aldric')) {
    return {
      actLabel: 'ATO I',
      title: 'Investigue a Vila e fale com o Capitão Aldric',
      targetZone: 'Vila de Thaisgard',
      hint: 'Aldric está na Praça Central. Procure também o pergaminho brilhante no sul da Vila.',
    };
  }
  if (!story.fragments.emerald) {
    return {
      actLabel: 'ATO II',
      title: 'Recupere o Fragmento Esmeralda no Bosque de Rook',
      targetZone: 'Bosque de Rook',
      hint: 'Siga pelo portal Norte. Estradas de terra evitam emboscadas e há pistas com pó astral na mata.',
    };
  }
  if (!story.puzzlesSolved.includes('puzzle_observatorio')) {
    return {
      actLabel: 'ATO III',
      title: 'Investigue as Ruínas do Observatório (Oeste)',
      targetZone: 'Ruínas do Observatório',
      hint: 'Fale com o Arquivista Bram, colete a Tábua do Eclipse e resolva o Altar do Astrolábio.',
    };
  }
  if (!story.fragments.sapphire || !story.puzzlesSolved.includes('puzzle_cripta')) {
    return {
      actLabel: 'ATO IV',
      title: 'Desvende a Cripta de Carlin e o Sarcófago',
      targetZone: 'Cripta de Carlin',
      hint: 'Siga a Leste da Vila. Derrote Vaelor e resolva o Sarcófago para abrir as Minas de Kazordoon.',
    };
  }
  if (frags < 3 && !story.puzzlesSolved.includes('puzzle_minas')) {
    return {
      actLabel: 'ATO V',
      title: 'Conquiste o Pântano ou desça às Minas de Kazordoon',
      targetZone: 'Pântano / Minas',
      hint: `Fragmentos: ${frags}/3 · Pistas: ${cluesCount}/8. A Forja nas Minas abre um atalho secreto para Drakoria!`,
    };
  }
  if (
    !story.flags.includes('sanctuary_truth') &&
    cluesCount >= 3 &&
    story.flags.includes('obs_seal_open')
  ) {
    return {
      actLabel: 'ATO V · SEGREDO',
      title: 'Entre no Santuário Submerso (Norte das Ruínas)',
      targetZone: 'Santuário Submerso',
      hint: 'O Espelho da Verdade revela o segredo do Rei Aldor e desbloqueia o final secreto!',
    };
  }
  if (!story.flags.includes('dragon_defeated')) {
    return {
      actLabel: 'ATO VI',
      title: 'Infiltre Drakoria e enfrente o Dragão Ancestral',
      targetZone: 'Fortaleza de Drakoria',
      hint: 'Entre pelo Norte do Pântano (3 fragmentos) ou pelo Túnel Anão das Minas (Forja + 2 fragmentos).',
    };
  }
  return {
    actLabel: 'FINAL',
    title: 'Decida o destino da Coroa de Solstício',
    targetZone: 'Vila / Fortaleza',
    hint: 'Converse com Malakor ou com o Capitão Aldric para selar o futuro de Thaisgard.',
  };
}

export function buildIntroDialogue(playerName: string): ActiveDialogue {
  return {
    currentNodeId: 'intro_1',
    nodes: {
      intro_1: {
        id: 'intro_1',
        speaker: 'Narrador das Crônicas',
        role: 'Prólogo · O Eclipse de Thaisgard',
        portraitKey: 'statue',
        text: `Há doze anos, na noite do Eclipse, o Rei Aldor desapareceu e a Coroa de Solstício se partiu em três fragmentos. Hoje, ${playerName} chega à Vila de Thaisgard enquanto rumores falam de portais selados, ruínas esquecidas e feras raras à espreita.`,
        nextNodeId: 'intro_2',
      },
      intro_2: {
        id: 'intro_2',
        speaker: 'Narrador das Crônicas',
        role: 'Dica de Exploração',
        portraitKey: 'captain',
        text: 'Fale com o Capitão Aldric no centro da praça e investigue os pergaminhos luminosos (?) espalhados pelas 8 regiões. Estradas de terra são seguras contra emboscadas — e suas escolhas moldarão sua personalidade e o final da história!',
      },
    },
  };
}

export function buildBossVictoryDialogue(
  enemyId: string,
  playerName: string
): ActiveDialogue | null {
  if (enemyId === 'alpha_wolf') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Fragmento Esmeralda',
          role: 'Ato II Concluído',
          portraitKey: 'statue',
          text: `O brilho esmeralda se desprende do Lobo Alfa e pulsa em sua mochila, ${playerName}! Entre os pelos da fera cai um selo rachado com o símbolo das Ruínas do Observatório, a Oeste da Vila.`,
          grantFlag: 'got_emerald',
          journalEntry: {
            id: 'act2_emerald',
            title: 'Ato II: O Fragmento Esmeralda',
            text: 'Você derrotou o Lobo Alfa de Rook e encontrou um selo do Observatório. Investigue as Ruínas a Oeste da Vila!',
          },
        },
      },
    };
  }

  if (enemyId === 'necromancer') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Necromante Vaelor',
          role: 'Últimas Palavras · Ato IV',
          portraitKey: 'necromancer',
          text: `"Cof... Você venceu, ${playerName}. Leve o Fragmento Safira... mas ouça antes que eu caia: eu não roubei a Coroa! O próprio Rei Aldor me implorou para escondê-la. Resolva o Sarcófago desta Cripta e pergunte aos anões de Kazordoon!"`,
          grantFlag: 'got_sapphire',
          grantClue: {
            id: 'clue_vaelor_confissao',
            title: 'Confissão de Vaelor',
            zone: 'Cripta de Carlin',
            summary: 'Antes de cair, Vaelor revelou que o Rei Aldor lhe pediu para esconder o Fragmento Safira.',
          },
          journalEntry: {
            id: 'act4_sapphire',
            title: 'Ato IV: A Confissão de Vaelor',
            text: 'Você recuperou o Fragmento Safira. Vaelor afirmou ter agido a pedido do Rei Aldor e apontou para as Minas de Kazordoon.',
          },
        },
      },
    };
  }

  if (enemyId === 'giant_spider') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Fragmento Rubi',
          role: 'Ato V Concluído',
          portraitKey: 'statue',
          text: `A Matriarca Arachna tomba nas águas do brejo e o Fragmento Rubi se ergue incandescente! Agora o selo do Portão de Drakoria ao Norte estremece — mas se ainda não desvendou o Santuário Submerso, esta é sua chance antes do confronto final.`,
          grantFlag: 'got_ruby',
          journalEntry: {
            id: 'act5_ruby',
            title: 'Ato V: O Fragmento Rubi',
            text: 'A Matriarca Arachna caiu no Pântano de Venore. Os caminhos para a Fortaleza de Drakoria estão ao alcance.',
          },
        },
      },
    };
  }

  if (enemyId === 'sanctuary_warden') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Guardião do Espelho',
          role: 'Provação do Santuário',
          portraitKey: 'sanctuary_warden',
          text: `"Sua lâmina e sua mente provaram-se dignas, ${playerName}. Aproxime-se do Espelho da Verdade neste salão e responda com base nas pistas que coletou para receber o segredo final do Rei Aldor."`,
          grantFlag: 'warden_defeated',
          journalEntry: {
            id: 'secret_warden',
            title: 'Segredo: Guardião do Espelho',
            text: 'Você superou o Guardião do Santuário Submerso e conquistou o direito de consultar o Espelho da Verdade.',
          },
        },
      },
    };
  }

  if (enemyId === 'red_dragon') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Drakon, o Dragão Ancestral',
          role: 'Ato VI · Clímax',
          portraitKey: 'dragon',
          text: `"Impressionante, mortal ${playerName}... As cinzas reconhecem seu valor. A Coroa de Solstício agora é inteiramente sua. Fale com Malakor aqui na cidadela ou retorne ao Capitão Aldric na Vila para escolher o destino do reino!"`,
          grantFlag: 'dragon_defeated',
          journalEntry: {
            id: 'act6_dragon',
            title: 'Ato VI: A Queda de Drakon',
            text: 'Você derrotou o Dragão Vermelho Ancestral em Drakoria! Fale com Aldric na Vila ou Malakor na Fortaleza para selar o final.',
          },
        },
      },
    };
  }

  return null;
}

export function buildPuzzleModal(
  puzzleId: PuzzleId,
  player: PlayerState
): ActivePuzzleModal {
  const hasClue = (id: string) => player.story.clues.some((c) => c.id === id);

  if (puzzleId === 'puzzle_observatorio') {
    const knowsClue = hasClue('clue_obs_astrolabio');
    return {
      puzzleId,
      entityId: 'puzzle_observatorio_altar',
      title: 'Altar do Astrolábio Antigo',
      subtitle: 'Enigma de Sequência — Ruínas do Observatório',
      riddle:
        'Três discos celestes giram ao redor de uma lente quebrada: "Primeiro a prata da noite desperta; depois o ouro do meio-dia aquece a pedra; por fim, a sombra une ambos e revela o caminho submerso."',
      clueHint: knowsClue
        ? 'Sua Pista (Tábua do Eclipse Solar) confirma a ordem exata: LUA -> SOL -> ECLIPSE.'
        : 'Dica de Investigação: procure a Tábua do Eclipse Solar a nordeste das Ruínas para confirmar a sequência.',
      hasRequiredClue: knowsClue,
      mode: 'sequence',
      options: [
        { id: 'sol', label: 'Disco do Sol', symbol: '☀' },
        { id: 'lua', label: 'Disco da Lua', symbol: '☾' },
        { id: 'estrela', label: 'Disco da Estrela', symbol: '✦' },
        { id: 'eclipse', label: 'Disco do Eclipse', symbol: '◉' },
      ],
      expectedSequence: ['lua', 'sol', 'eclipse'],
      rewardFlag: 'obs_seal_open',
      rewardText:
        'As engrenagens celestes se alinham! O selo astronômico do portal ao Norte estala. Reúna 3 pistas de investigação para atravessar ao Santuário Submerso!',
      rewardGold: 75,
      grantClue: {
        id: 'clue_obs_portal',
        title: 'Coordenadas do Santuário',
        zone: 'Ruínas do Observatório',
        summary:
          'O Astrolábio revelou que o Rei Aldor selou o Santuário Submerso usando a mesma magia da Coroa.',
      },
    };
  }

  if (puzzleId === 'puzzle_cripta') {
    const knowsClue = hasClue('clue_cripta_sarcofago');
    return {
      puzzleId,
      entityId: 'puzzle_cripta_altar',
      title: 'Sarcófago dos Três Selos',
      subtitle: 'Enigma de Sequência — Cripta de Carlin',
      riddle:
        'Três brasões reais em relevo guardam a passagem subterrânea: "Antes de reinar, abre-se o cofre; depois ergue-se o diadema; por último, todo trono retorna ao pó."',
      clueHint: knowsClue
        ? 'Sua Pista (Inscrição Funerária de Aldor) confirma: CHAVE -> COROA -> CINZAS.'
        : 'Dica de Investigação: há uma Inscrição Funerária escondida na ala sudeste da Cripta.',
      hasRequiredClue: knowsClue,
      mode: 'sequence',
      options: [
        { id: 'coroa', label: 'Brasão da Coroa', symbol: '♛' },
        { id: 'chave', label: 'Brasão da Chave', symbol: '⚷' },
        { id: 'espada', label: 'Brasão da Espada', symbol: '⚔' },
        { id: 'cinzas', label: 'Brasão das Cinzas', symbol: '⚱' },
      ],
      expectedSequence: ['chave', 'coroa', 'cinzas'],
      rewardFlag: 'cripta_vault_open',
      rewardText:
        'A tampa de pedra desliza com estrondo! A escada ao Sul para as Minas de Kazordoon e o Relicário da Cripta foram destrancados!',
      rewardGold: 105,
    };
  }

  if (puzzleId === 'puzzle_minas') {
    const knowsClue = hasClue('clue_minas_forja');
    return {
      puzzleId,
      entityId: 'puzzle_minas_altar',
      title: 'Forja dos Cristais de Kazordoon',
      subtitle: 'Enigma de Sequência — Minas de Kazordoon',
      riddle:
        'Três alavancas de runa alimentam o forno anão: "Primeiro purifica-se a gema transparente; depois derrama-se o sangue da montanha; enfim tempera-se o metal da lâmina."',
      clueHint: knowsClue
        ? 'Sua Pista (Planta da Coroa de Solstício) confirma a têmpera anã: QUARTZO -> MAGMA -> AÇO.'
        : 'Dica de Investigação: encontre a Planta da Coroa nas galerias a sudoeste das Minas.',
      hasRequiredClue: knowsClue,
      mode: 'sequence',
      options: [
        { id: 'magma', label: 'Alavanca de Magma', symbol: '🔥' },
        { id: 'aco', label: 'Alavanca de Aço', symbol: '⚒' },
        { id: 'quartzo', label: 'Alavanca de Quartzo', symbol: '◆' },
        { id: 'gelo', label: 'Alavanca de Geada', symbol: '❄' },
      ],
      expectedSequence: ['quartzo', 'magma', 'aco'],
      rewardFlag: 'minas_forge_key',
      rewardText:
        'A Forja Anã desperta em chamas azuis! Você forjou a Chave Dracônica: o Túnel Anão a Leste (atalho para Drakoria com 2+ Fragmentos) e o Cofre Real dos Anões estão abertos!',
      rewardGold: 145,
      grantClue: {
        id: 'clue_minas_tempera',
        title: 'A Falha da Coroa',
        zone: 'Minas de Kazordoon',
        summary:
          'Sem a têmpera de quartzo de Kazordoon, a Coroa de Solstício consome lentamente a mente do portador.',
      },
    };
  }

  // puzzle_santuario — Deduction puzzle!
  const knowsTestament = hasClue('clue_santuario_espelho');
  return {
    puzzleId: 'puzzle_santuario',
    entityId: 'puzzle_santuario_altar',
    title: 'Espelho da Verdade de Aldor',
    subtitle: 'Dedução Investigativa — Santuário Submerso',
    riddle:
      'Uma voz serena ecoa das águas prateadas: "Muitos culpam Vaelor ou Drakon pela ruína de Thaisgard. Mas com base em todas as pistas que você reuniu: por que o próprio Rei Aldor dividiu e ocultou a Coroa de Solstício?"',
    clueHint: knowsTestament
      ? 'O Testamento do Rei Aldor e as plantas de Kazordoon deixam claro: a Coroa drenava a alma de quem a usava, e Aldor preferiu parti-la em três para salvar o reino.'
      : 'Investigue o Testamento do Rei Aldor aqui no Santuário e as pistas das Minas antes de responder.',
    hasRequiredClue: knowsTestament,
    mode: 'deduction',
    options: [
      {
        id: 'vaelor_roubou',
        label: 'Porque Vaelor a roubou para dominar o dragão',
        detail: 'A versão oficial contada na taverna de Thaisgard.',
      },
      {
        id: 'aldor_temia_coroa',
        label: 'Porque a Coroa consumia a alma do portador e Aldor a partiu para proteger o reino',
        detail: 'Baseado nos arquivos, nas plantas anãs e no Testamento Real.',
      },
      {
        id: 'drakon_exigiu',
        label: 'Porque Drakon exigiu as três gemas como tributo de paz',
        detail: 'Lenda antiga dos mercadores de Venore.',
      },
    ],
    correctOptionId: 'aldor_temia_coroa',
    rewardFlag: 'sanctuary_truth',
    rewardText:
      'O Espelho brilha com luz pura! Você descobriu a Verdade do Solstício: agora poderá purificar a Coroa com o segredo de Aldor (Final Secreto: Guardião da Verdade) e abrir a Arca do Solstício!',
    rewardGold: 180,
  };
}

export function buildStoryDialogue(
  storyId: string,
  player: PlayerState
): ActiveDialogue {
  const { story } = player;
  const frags = countFragments(story);
  const domTrait = getDominantTrait(story);

  // ============================================================
  // INVESTIGATION CLUES (World interactive notes/artifacts)
  // ============================================================
  if (storyId === 'clue_vila_sigilo') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Pergaminho do Arquivo Real',
          role: 'Pista de Investigação • Vila',
          portraitKey: 'clue_note',
          text: 'Um registro parcialmente queimado assinado pelo escriba da corte: "Na noite do Eclipse, ninguém arrombou a sala do trono. O próprio Rei Aldor retirou a Coroa do pedestal antes de partir rumo ao Observatório."',
          grantClue: {
            id: 'clue_vila_sigilo',
            title: 'Registro da Noite do Eclipse',
            zone: 'Vila de Thaisgard',
            summary: 'A sala do trono não foi invadida — o Rei Aldor levou a Coroa por conta própria.',
          },
          choices: [{ label: 'Guardar pista no Caderno (+1 Astúcia)', grantTrait: 'astucia' }],
        },
      },
    };
  }

  if (storyId === 'clue_bosque_pegadas') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Pegadas com Pó Astral',
          role: 'Pista de Investigação • Bosque',
          portraitKey: 'clue_note',
          text: 'Marcas de botas pesadas junto a cinzas azuladas levam do Bosque em direção às Ruínas do Observatório. Alguém usou selos de contenção para impedir que o Fragmento Esmeralda enlouquecesse o Lobo Alfa — mas o selo falhou.',
          grantClue: {
            id: 'clue_bosque_pegadas',
            title: 'Rastro de Pó Astral',
            zone: 'Bosque de Rook',
            summary: 'O Fragmento Esmeralda tinha um selo de contenção do Observatório que se rompeu recentemente.',
          },
          choices: [{ label: 'Anotar conexão com o Observatório (+1 Astúcia)', grantTrait: 'astucia' }],
        },
      },
    };
  }

  if (storyId === 'clue_obs_diario') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Diário Rasgado do Astrônomo',
          role: 'Pista de Investigação • Ruínas',
          portraitKey: 'clue_note',
          text: '"Vaelor tentou avisar o conselho, mas foi banido para a Cripta. O Rei Aldor chorou ao ordenar que os anões de Kazordoon ocultassem a planta original da Coroa. Só quem abrir o Santuário Submerso saberá a verdade."',
          grantClue: {
            id: 'clue_obs_diario',
            title: 'Diário do Astrônomo',
            zone: 'Ruínas do Observatório',
            summary: 'Vaelor não foi um traidor comum; ele e os anões de Kazordoon conheciam o defeito da Coroa.',
          },
          choices: [{ label: 'Registrar no Caderno' }],
        },
      },
    };
  }

  if (storyId === 'clue_obs_astrolabio') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Tábua do Eclipse Solar',
          role: 'Pista de Enigma • Ruínas',
          portraitKey: 'clue_note',
          text: 'Um diagrama entalhado em mármore mostra três fases ligadas por setas douradas: "1º LUA — 2º SOL — 3º ECLIPSE. Somente nessa ordem o Altar do Astrolábio destrava o caminho ao Norte."',
          grantClue: {
            id: 'clue_obs_astrolabio',
            title: 'Sequência do Astrolábio',
            zone: 'Ruínas do Observatório',
            summary: 'Ordem do Altar do Astrolábio: Lua -> Sol -> Eclipse.',
          },
          choices: [{ label: 'Memorizar sequência (+1 Astúcia)', grantTrait: 'astucia' }],
        },
      },
    };
  }

  if (storyId === 'clue_cripta_sarcofago') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Inscrição Funerária de Aldor',
          role: 'Pista de Enigma • Cripta',
          portraitKey: 'clue_note',
          text: 'Entalhado na parede úmida perto das urnas: "O juramento dos guardiões da Cripta grava três passos sobre o Sarcófago: primeiro a CHAVE, depois a COROA, e por fim as CINZAS. Assim se abre a descida para Kazordoon."',
          grantClue: {
            id: 'clue_cripta_sarcofago',
            title: 'Juramento do Sarcófago',
            zone: 'Cripta de Carlin',
            summary: 'Ordem do Sarcófago dos Três Selos: Chave -> Coroa -> Cinzas.',
          },
          choices: [{ label: 'Registrar código da Cripta' }],
        },
      },
    };
  }

  if (storyId === 'clue_pantano_frasco') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Frasco com Selo Real',
          role: 'Pista de Investigação • Pântano',
          portraitKey: 'clue_note',
          text: 'Dentro de um estojo selado contra o veneno de Venore há uma carta de Malakor para Drakon: "Se o viajante reunir os três fragmentos sem a têmpera de Kazordoon ou o Espelho de Aldor, a Coroa se tornará sua prisão."',
          grantClue: {
            id: 'clue_pantano_frasco',
            title: 'Carta Interceptada de Malakor',
            zone: 'Pântano de Venore',
            summary: 'Malakor sabe que usar a Coroa sem purificação aprisiona o herói à vontade de Drakon.',
          },
          choices: [{ label: 'Guardar evidência crucial (+1 Astúcia)', grantTrait: 'astucia' }],
        },
      },
    };
  }

  if (storyId === 'clue_minas_forja') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Planta da Coroa de Solstício',
          role: 'Pista de Enigma • Minas',
          portraitKey: 'clue_note',
          text: 'Desenho técnico dos mestres anões: "A liga dracônica falha sem pureza mineral. Para reacender a Forja dos Cristais e abrir o túnel secreto: 1º QUARTZO, 2º MAGMA, 3º AÇO."',
          grantClue: {
            id: 'clue_minas_forja',
            title: 'Receita da Forja Anã',
            zone: 'Minas de Kazordoon',
            summary: 'Ordem da Forja dos Cristais: Quartzo -> Magma -> Aço.',
          },
          choices: [{ label: 'Copiar esquema da forja' }],
        },
      },
    };
  }

  if (storyId === 'clue_santuario_espelho') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Testamento do Rei Aldor',
          role: 'Pista Suprema • Santuário',
          portraitKey: 'clue_note',
          text: '"Eu, Aldor, parti minha própria Coroa. A cada eclipse ela bebia minhas memórias e pedia guerra. Entreguei a Safira a Vaelor para escondê-la e ergui este Espelho. Que um herói lúcido purifique a Coroa sem cair em sua ganância."',
          grantClue: {
            id: 'clue_santuario_espelho',
            title: 'Testamento do Rei Aldor',
            zone: 'Santuário Submerso',
            summary: 'Aldor partiu a Coroa de propósito porque ela drenava a alma do portador.',
          },
          choices: [{ label: 'Honrar a memória de Aldor (+1 Compaixão)', grantTrait: 'compaixao' }],
        },
      },
    };
  }

  // ============================================================
  // LORE STONES
  // ============================================================
  if (storyId === 'lore_crown') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Estátua da Coroa de Solstício',
          role: 'Monumento Histórico',
          portraitKey: 'statue',
          text: '"Três gemas sustentam a luz de Thaisgard: Esmeralda (Bosque), Safira (Cripta) e Rubi (Pântano). Mas os sábios lembram: a Coroa só obedece a quem conhece tanto o ferro quanto a verdade."',
          choices: [{ label: 'Refletir sobre a inscrição' }],
        },
      },
    };
  }

  if (storyId === 'lore_rook') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Marco dos Antigos Guardiões',
          role: 'Relíquia do Bosque',
          portraitKey: 'statue',
          text: '"Caçadores atentos notam: criaturas comuns rondam as clareiras, mas sob presságios abençoados surge o lendário Lobo Fantasma Prateado, guardião de tesouros que nenhuma fera comum carrega."',
          choices: [{ label: 'Anotar dica sobre monstros raros' }],
        },
      },
    };
  }

  if (storyId === 'lore_venore') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Obelisco do Brejo',
          role: 'Crônica de Venore',
          portraitKey: 'statue',
          text: '"As águas negras escondem a Hidra do Lodo. Poucos sobreviveram para contar, mas seu escudo de escamas resiste até ao sopro de Drakon."',
          choices: [{ label: 'Continuar expedição' }],
        },
      },
    };
  }

  if (storyId === 'lore_drakoria') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Estela de Obsidiana',
          role: 'Crônica de Drakoria',
          portraitKey: 'statue',
          text: '"Drakon não invadiu Thaisgard por ódio — ele espera o portador digno da Coroa. Quem chega apenas pela força enfrenta chamas eternas; quem traz a Verdade do Santuário pode encerrar o ciclo."',
          choices: [{ label: 'Seguir rumo ao trono vulcânico' }],
        },
      },
    };
  }

  if (storyId === 'lore_templo') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Tomo das Fraquezas dos Chefes',
          role: 'Biblioteca Sagrada do Templo',
          portraitKey: 'statue',
          text: '"Todo grande Guardião está protegido por um Selo Rúnico: derrote primeiro o Elite da masmorra para quebrá-lo! Quanto às armas: FOGO (+40%) derrete o Lobo Alfa e Arachna; SAGRADO (+40%) destrói Vaelor e mortos-vivos; ARCANO perfura Golems e o Guardião do Espelho; GELO (+40%) é a chave para vencer Drakon!"',
          choices: [{ label: 'Memorizar fraquezas elementais' }],
        },
      },
    };
  }

  if (storyId === 'lore_builds') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Grimório de Builds de Armas',
          role: 'Arquivo Real de Thaisgard',
          portraitKey: 'statue',
          text: '"Os chefes de Thaisgard entram em FÚRIA abaixo de 50% de vida. Para vencê-los, colete materiais de monstros e contratos na Taverna, forje armas especializadas na Bigorna de Gorin, tempere seu equipamento até +5 e encante Runas Elementais de acordo com a masmorra!"',
          choices: [{ label: 'Fechar grimório' }],
        },
      },
    };
  }

  if (storyId === 'rowan') {
    const alreadyHelped = story.flags.includes('rowan_welcome_gift');
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Taverneiro Rowan',
          role: 'Dono da Taverna do Javali Dourado',
          portraitKey: 'innkeeper',
          text: alreadyHelped
            ? `Bem-vindo de volta, ${player.name}! Confira o Quadro de Contratos ali no fundo — cumprir caçadas rende pilhas de materiais raros para a Forja do Gorin.`
            : `Ei, ${player.name}! Quer sobreviver aos novos Guardiões das masmorras? Esqueça enfrentar chefes com espada enferrujada: aceite Contratos no quadro ao lado, junte materiais e forje uma build elemental na casa do Gorin!`,
          choices: alreadyHelped
            ? [
                {
                  label: '"Qual o segredo para vencer Drakon?"',
                  nextNodeId: 'drakon_tip',
                },
                { label: 'Obrigado, Rowan!' },
              ]
            : [
                {
                  label: '"Pode deixar — vou começar pelas caçadas!" (+35 gp + Poção)',
                  nextNodeId: 'gift',
                  grantFlag: 'rowan_welcome_gift',
                  grantGold: 35,
                  grantItem: 'healthPotion',
                  grantTrait: 'astucia',
                },
              ],
        },
        gift: {
          id: 'gift',
          speaker: 'Taverneiro Rowan',
          role: 'Dono da Taverna',
          portraitKey: 'innkeeper',
          text: 'Tome 35 moedas e uma poção por conta da casa! Lembre-se: cada masmorra agora tem um Guardião Elite que mantém o selo do Chefe — cace-o primeiro para coletar materiais raros e abrir caminho.',
        },
        drakon_tip: {
          id: 'drakon_tip',
          speaker: 'Taverneiro Rowan',
          role: 'Dono da Taverna',
          portraitKey: 'innkeeper',
          text: 'Drakon resiste a Fogo (-35%) e tem 19 de CA! Forje o Gume Glacial Mata-Dragões (ou encante sua arma com Runa Glacial), tempere-a até +4 ou +5 e leve Runas SD preparadas na Bancada de Alquimia do Arquivo!',
        },
      },
    };
  }

  // ============================================================
  // MAIN CHARACTERS & CHARACTER DEVELOPMENT DIALOGUES
  // ============================================================
  if (storyId === 'aldric') {
    if (story.flags.includes('dragon_defeated') && !story.endingTitle) {
      const hasTruth = story.flags.includes('sanctuary_truth');
      const choices: DialogueNode['choices'] = [
        {
          label: 'Restaurar a Coroa na Praça Real (Final: Guardião da Luz)',
          nextNodeId: 'end_light',
          grantTrait: 'compaixao',
          completeEnding: {
            flag: 'ending_light',
            title: 'Guardião da Luz de Thaisgard',
          },
        },
        {
          label: 'Assumir o Trono como Soberano (Final: Rei de Solstício)',
          nextNodeId: 'end_king',
          grantTrait: 'valor',
          completeEnding: {
            flag: 'ending_king',
            title: 'Soberano da Coroa de Solstício',
          },
        },
      ];
      if (hasTruth) {
        choices.unshift({
          label: 'Purificar a Coroa com o Segredo de Aldor (FINAL SECRETO)',
          nextNodeId: 'end_truth',
          grantTrait: 'astucia',
          completeEnding: {
            flag: 'ending_truth',
            title: 'Guardião da Verdade Eterna',
          },
        });
      }
      return {
        currentNodeId: 'victory',
        nodes: {
          victory: {
            id: 'victory',
            speaker: 'Capitão Aldric',
            role: 'Comandante de Thaisgard',
            portraitKey: 'captain',
            text: hasTruth
              ? `Você derrotou Drakon e ainda trouxe à tona o Testamento do Rei Aldor, ${player.name}! Toda Thaisgard aguarda sua decisão final sobre a Coroa.`
              : `Drakon caiu! Os sinos da Vila tocam pela primeira vez em 12 anos, ${player.name}. Como você selará o destino da Coroa de Solstício?`,
            choices,
          },
          end_truth: {
            id: 'end_truth',
            speaker: 'Capitão Aldric',
            role: 'Epílogo Secreto',
            portraitKey: 'captain',
            text: 'Com a têmpera de Kazordoon e a luz do Espelho Real, a maldição da Coroa se desfaz em poeira estelar! O espírito de Aldor finalmente descansa e Thaisgard entra em uma era de paz verdadeira.',
            journalEntry: {
              id: 'ending_secret',
              title: 'Epílogo Secreto: Guardião da Verdade',
              text: 'Você investigou cada pista, venceu os enigmas antigos e purificou a Coroa de Solstício para sempre.',
            },
          },
          end_light: {
            id: 'end_light',
            speaker: 'Capitão Aldric',
            role: 'Epílogo',
            portraitKey: 'captain',
            text: 'A Coroa volta ao pedestal da Praça sob aplausos da vila inteira. Seu nome será cantado por gerações como o Guardião da Luz!',
            journalEntry: {
              id: 'ending_light',
              title: 'Epílogo: Guardião da Luz',
              text: 'A Coroa de Solstício voltou ao povo de Thaisgard e o eclipse chegou ao fim.',
            },
          },
          end_king: {
            id: 'end_king',
            speaker: 'Capitão Aldric',
            role: 'Epílogo',
            portraitKey: 'captain',
            text: 'Ajoelho-me perante a nova liderança de Thaisgard! Com aço firme e a Coroa em sua fronte, nenhuma sombra ousará cruzar nossas fronteiras.',
            journalEntry: {
              id: 'ending_king',
              title: 'Epílogo: Soberano de Solstício',
              text: 'Você ergueu a Coroa sobre a própria fronte e assumiu o trono de Thaisgard.',
            },
          },
        },
      };
    }

    if (story.flags.includes('met_aldric')) {
      const traitLine =
        domTrait === 'astucia'
          ? 'Notei seu olhar investigativo — fale com o Arquivista Bram nas Ruínas a Oeste.'
          : domTrait === 'compaixao'
          ? 'Os aldeões elogiam sua compaixão. Eles confiam em você.'
          : domTrait === 'valor'
          ? 'Sua bravura em combate já corre pela praça inteira!'
          : 'Explore com calma e use as estradas de terra para planejar suas expedições.';

      return {
        currentNodeId: 'progress',
        nodes: {
          progress: {
            id: 'progress',
            speaker: 'Capitão Aldric',
            role: 'Comandante de Thaisgard',
            portraitKey: 'captain',
            text: `Relatório de missão: ${frags}/3 Fragmentos, ${story.clues.length} pista(s) investigada(s) e ${story.puzzlesSolved.length}/4 enigmas resolvidos. ${traitLine}`,
            choices: [
              {
                label: 'Perguntar sobre o Observatório a Oeste',
                nextNodeId: 'obs_info',
              },
              { label: 'Voltar à expedição' },
            ],
          },
          obs_info: {
            id: 'obs_info',
            speaker: 'Capitão Aldric',
            role: 'Comandante de Thaisgard',
            portraitKey: 'captain',
            text: 'O Arquivista Bram acampou nas Ruínas do Observatório, saindo pelo portal Oeste da Vila. Dizem que há um santuário trancado por trás de um enigma astronômico.',
          },
        },
      };
    }

    return {
      currentNodeId: 'intro',
      nodes: {
        intro: {
          id: 'intro',
          speaker: 'Capitão Aldric',
          role: 'Comandante de Thaisgard',
          portraitKey: 'captain',
          text: `Bem-vindo à linha de frente, ${player.name}. Há 12 anos a Coroa de Solstício se partiu em três fragmentos: no Bosque (Norte), na Cripta (Leste) e no Pântano. Mas há algo estranho nessa história... O que te motiva a aceitar essa jornada?`,
          grantFlag: 'met_aldric',
          journalEntry: {
            id: 'act1_aldric',
            title: 'Ato I: O Chamado de Thaisgard',
            text: 'Capitão Aldric revelou o paradeiro dos 3 Fragmentos e mencionou segredos nas Ruínas do Observatório a Oeste.',
          },
          choices: [
            {
              label: '"Vou enfrentar qualquer monstro de frente!" (+Valor)',
              nextNodeId: 'valor_resp',
              grantTrait: 'valor',
              grantItem: 'healthPotion',
            },
            {
              label: '"Quero investigar quem realmente partiu a Coroa." (+Astúcia)',
              nextNodeId: 'astucia_resp',
              grantTrait: 'astucia',
              grantGold: 30,
            },
            {
              label: '"Faço isso para proteger o povo da Vila." (+Compaixão)',
              nextNodeId: 'compaixao_resp',
              grantTrait: 'compaixao',
              grantItem: 'manaPotion',
            },
          ],
        },
        valor_resp: {
          id: 'valor_resp',
          speaker: 'Capitão Aldric',
          role: 'Comandante de Thaisgard',
          portraitKey: 'captain',
          text: 'Espírito de guerreiro! Leve esta Poção de Vida. Comece pelo Bosque de Rook ao Norte — e lembre-se: estradas de terra evitam emboscadas.',
        },
        astucia_resp: {
          id: 'astucia_resp',
          speaker: 'Capitão Aldric',
          role: 'Comandante de Thaisgard',
          portraitKey: 'captain',
          text: 'Mente afiada! Pegue 30 moedas de ouro para suprimentos. Comece olhando o pergaminho no sul da Vila e visite as Ruínas do Observatório a Oeste.',
        },
        compaixao_resp: {
          id: 'compaixao_resp',
          speaker: 'Capitão Aldric',
          role: 'Comandante de Thaisgard',
          portraitKey: 'captain',
          text: 'Um coração nobre vale mais que cem espadas. Aceite esta Poção de Mana e procure o Patrulheiro Kael no Bosque ao Norte.',
        },
      },
    };
  }

  if (storyId === 'kael') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Patrulheiro Kael',
          role: 'Batedor do Bosque de Rook',
          portraitKey: 'ranger',
          text: story.fragments.emerald
            ? 'Você derrubou o Lobo Alfa e acalmou o Bosque! Se quiser caçar troféus raros, fique atento: o Lobo Fantasma Prateado às vezes aparece no capim alto e derruba equipamentos únicos.'
            : 'Cuidado na mata fechada, viajante! O Lobo Alfa enlouqueceu depois de engolir o Fragmento Esmeralda no norte do Bosque. Também vi pegadas com pó brilhante a noroeste.',
          choices: story.fragments.emerald
            ? [{ label: 'Agradecer pelas informações' }]
            : [
                {
                  label: 'Rastrear o ponto fraco do Lobo [Teste DES CD 11]',
                  check: {
                    stat: 'dex',
                    dc: 11,
                    successNodeId: 'track_ok',
                    failNodeId: 'track_fail',
                  },
                  grantTrait: 'astucia',
                },
                {
                  label: 'Oferecer ajuda para proteger a trilha (+Compaixão)',
                  nextNodeId: 'help_resp',
                  grantTrait: 'compaixao',
                  grantItem: 'healthPotion',
                },
              ],
        },
        track_ok: {
          id: 'track_ok',
          speaker: 'Patrulheiro Kael',
          role: 'Batedor do Bosque de Rook',
          portraitKey: 'ranger',
          text: 'Excelente leitura de pegadas! Receba a Bênção do Caçador (+2 ATK por 12 turnos) para derrubar o Lobo Alfa.',
          choices: [
            {
              label: 'Receber Bênção do Caçador',
              grantBlessing: {
                name: 'Mira de Kael',
                atkBonus: 2,
                acBonus: 0,
                lootBonus: 12,
                turnsLeft: 12,
              },
            },
          ],
        },
        track_fail: {
          id: 'track_fail',
          speaker: 'Patrulheiro Kael',
          role: 'Batedor do Bosque de Rook',
          portraitKey: 'ranger',
          text: 'A chuva apagou metade das pegadas, mas o Lobo Alfa está lá no norte. Fique pronto para curar quando ele rosnar!',
        },
        help_resp: {
          id: 'help_resp',
          speaker: 'Patrulheiro Kael',
          role: 'Batedor do Bosque de Rook',
          portraitKey: 'ranger',
          text: 'Obrigado por pensar nos viajantes! Fique com esta Poção de Vida — você vai precisar mais do que eu.',
        },
      },
    };
  }

  if (storyId === 'bram') {
    const solvedObs = story.puzzlesSolved.includes('puzzle_observatorio');
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Arquivista Bram',
          role: 'Estudioso do Observatório',
          portraitKey: 'archivist',
          text: solvedObs
            ? `Incrível! O Astrolábio abriu o selo! Com ${story.clues.length} pista(s) reunida(s), assim que tiver pelo menos 3 pistas você poderá atravessar o portal ao Norte para o Santuário Submerso.`
            : 'Finalmente alguém que não tem medo de livros velhos! O portal ao Norte leva ao Santuário Submerso do Rei Aldor, mas está trancado pelo Altar do Astrolábio no centro destas ruínas. Procure a Tábua do Eclipse Solar por aqui!',
          choices: [
            {
              label: 'Analisar runas estelares com Bram [Teste INT CD 12]',
              check: {
                stat: 'int',
                dc: 12,
                successNodeId: 'int_ok',
                failNodeId: 'int_fail',
              },
              grantTrait: 'astucia',
            },
            { label: 'Explorar as Ruínas' },
          ],
        },
        int_ok: {
          id: 'int_ok',
          speaker: 'Arquivista Bram',
          role: 'Estudioso do Observatório',
          portraitKey: 'archivist',
          text: 'Você entendeu a astronomia antiga de primeira! Tome esta Runa de Morte Súbita e um olhar aguçado para itens raros!',
          choices: [
            {
              label: 'Aceitar Runa e Bênção Estelar',
              grantItem: 'suddenDeathRune',
              grantBlessing: {
                name: 'Olhar Estelar',
                atkBonus: 1,
                acBonus: 1,
                lootBonus: 18,
                turnsLeft: 14,
              },
            },
          ],
        },
        int_fail: {
          id: 'int_fail',
          speaker: 'Arquivista Bram',
          role: 'Estudioso do Observatório',
          portraitKey: 'archivist',
          text: 'As estrelas antigas são confusas mesmo. Vasculhe o nordeste das ruínas atrás da Tábua do Eclipse — ela revela a ordem certa do Altar!',
        },
      },
    };
  }

  if (storyId === 'selene') {
    const solvedCripta = story.puzzlesSolved.includes('puzzle_cripta');
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Cronista Selene',
          role: 'Investigadora das Catacumbas',
          portraitKey: 'scholar',
          text: solvedCripta
            ? 'Você destravou o Sarcófago dos Três Selos! Agora a escada ao Sul leva às Minas de Kazordoon, onde os anões forjaram a Coroa original.'
            : 'Fale baixo! Vaelor domina a ala norte com o Fragmento Safira, mas nem tudo que dizem sobre ele é verdade. Além disso, o Sarcófago no centro esconde a passagem secreta para as Minas de Kazordoon!',
          choices: [
            {
              label: 'Decifrar os cantos necromânticos [Teste SAB CD 13]',
              check: {
                stat: 'wis',
                dc: 13,
                successNodeId: 'wis_ok',
                failNodeId: 'wis_fail',
              },
              grantTrait: 'compaixao',
            },
            { label: 'Seguir pelas catacumbas' },
          ],
        },
        wis_ok: {
          id: 'wis_ok',
          speaker: 'Cronista Selene',
          role: 'Investigadora das Catacumbas',
          portraitKey: 'scholar',
          text: 'Senti paz nas almas daqui quando você leu os versos! Receba minha proteção contra os mortos-vivos (+2 CA) e 45 moedas antigas.',
          choices: [
            {
              label: 'Receber Bênção de Selene',
              grantGold: 45,
              grantBlessing: {
                name: 'Vigilância de Selene',
                atkBonus: 1,
                acBonus: 2,
                lootBonus: 12,
                turnsLeft: 14,
              },
            },
          ],
        },
        wis_fail: {
          id: 'wis_fail',
          speaker: 'Cronista Selene',
          role: 'Investigadora das Catacumbas',
          portraitKey: 'scholar',
          text: 'O frio da cripta atrapalhou a leitura, mas procure a Inscrição Funerária no canto sudeste para abrir o Sarcófago!',
        },
      },
    };
  }

  if (storyId === 'durin') {
    const solvedMinas = story.puzzlesSolved.includes('puzzle_minas');
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Mestre Forjador Durin',
          role: 'Ancião de Kazordoon',
          portraitKey: 'forgemaster',
          text: solvedMinas
            ? 'Pela barba dos meus avós, você acendeu a Forja dos Cristais! O túnel a Leste leva direto à Fortaleza de Drakoria para quem carrega ao menos 2 Fragmentos — e cuidado com o raríssimo Wyrm de Ametista nos trilhos!'
            : 'Há anos ninguém desce da Cripta até nossas minas! Meus ancestrais forjaram a Coroa de Solstício, mas o Rei Aldor nos pediu para apagar a Forja dos Cristais. Se você encontrar a Planta no sudoeste e reacender a Forja, abrirei o Túnel Anão até Drakoria!',
          choices: [
            {
              label: 'Testar força na bigorna anã [Teste FOR CD 13]',
              check: {
                stat: 'str',
                dc: 13,
                successNodeId: 'str_ok',
                failNodeId: 'str_fail',
              },
              grantTrait: 'valor',
            },
            { label: 'Explorar as galerias de cristal' },
          ],
        },
        str_ok: {
          id: 'str_ok',
          speaker: 'Mestre Forjador Durin',
          role: 'Ancião de Kazordoon',
          portraitKey: 'forgemaster',
          text: 'Golpe digno de um anão! Afiei sua arma com pó de quartzo (+3 ATK por 14 turnos)!',
          choices: [
            {
              label: 'Aceitar Têmpera de Durin',
              grantBlessing: {
                name: 'Têmpera de Kazordoon',
                atkBonus: 3,
                acBonus: 1,
                lootBonus: 15,
                turnsLeft: 14,
              },
            },
          ],
        },
        str_fail: {
          id: 'str_fail',
          speaker: 'Mestre Forjador Durin',
          role: 'Ancião de Kazordoon',
          portraitKey: 'forgemaster',
          text: 'Haha, o martelo anão pesa mais do que parece! Mas não precisa só de força — ache a Planta e use a cabeça na Forja dos Cristais.',
        },
      },
    };
  }

  if (storyId === 'orin') {
    return {
      currentNodeId: 'root',
      nodes: {
        root: {
          id: 'root',
          speaker: 'Alquimista Orin',
          role: 'Erudito do Pântano de Venore',
          portraitKey: 'alchemist',
          text: story.fragments.ruby
            ? 'Você venceu a Matriarca Arachna! Se ainda não explorou o Santuário Submerso ou as Minas de Kazordoon, faça isso antes de encarar Drakon — ou avance direto pelo portão ao Norte!'
            : 'O veneno aqui derruba até cavaleiros blindados! Arachna guarda o Fragmento Rubi ao norte, e dizem que uma carta selada caiu nas ilhas do sudeste.',
          choices: [
            {
              label: 'Trocar 25g por Antídoto + Poção de Vida',
              costGold: 25,
              grantItem: 'antidote',
              nextNodeId: 'bought',
            },
            {
              label: 'Compartilhar suprimentos com Orin (+Compaixão)',
              nextNodeId: 'kind',
              grantTrait: 'compaixao',
              grantItem: 'antidote',
            },
            { label: 'Seguir pelo brejo' },
          ],
        },
        bought: {
          id: 'bought',
          speaker: 'Alquimista Orin',
          role: 'Erudito do Pântano de Venore',
          portraitKey: 'alchemist',
          text: 'Excelente negócio! Use o Antídoto assim que a Matriarca ou a Hidra do Lodo aplicarem veneno.',
        },
        kind: {
          id: 'kind',
          speaker: 'Alquimista Orin',
          role: 'Erudito do Pântano de Venore',
          portraitKey: 'alchemist',
          text: 'Raramente encontro alguém generoso neste brejo. Pegue um Antídoto por conta da casa!',
        },
      },
    };
  }

  // Malakor (Fortaleza de Drakoria)
  const hasTruth = story.flags.includes('sanctuary_truth');
  if (story.flags.includes('dragon_defeated') && !story.endingTitle) {
    return {
      currentNodeId: 'after_dragon',
      nodes: {
        after_dragon: {
          id: 'after_dragon',
          speaker: 'Malakor, o Arauto',
          role: 'Vigia das Cinzas',
          portraitKey: 'cultist',
          text: hasTruth
            ? 'Você conhece o Testamento de Aldor e venceu Drakon... Eu admito: eu queria usar a Coroa para destruir a nobreza de Thaisgard, mas você provou ser mais sábio do que todos nós. Vai aceitar o pacto das cinzas ou voltar à Vila para purificá-la?'
            : 'Impressionante... Até Drakon caiu perante você! A Coroa agora pulsa em suas mãos. Entregue-a ao Fogo Eterno e reine sobre as cinzas — ou volte ao Capitão Aldric na Vila!',
          choices: [
            {
              label: 'Selar o Pacto das Cinzas (Final: Senhor das Chamas)',
              nextNodeId: 'end_flame',
              grantTrait: 'valor',
              completeEnding: {
                flag: 'ending_flame',
                title: 'Senhor das Chamas de Drakoria',
              },
            },
            { label: 'Recusar e decidir o destino na Vila com Aldric' },
          ],
        },
        end_flame: {
          id: 'end_flame',
          speaker: 'Malakor, o Arauto',
          role: 'Epílogo Sombrio',
          portraitKey: 'cultist',
          text: 'As chamas de Drakoria se curvam ao seu comando! A velha ordem de Thaisgard termina hoje, e um novo império de fogo nasce sob seu nome.',
          journalEntry: {
            id: 'ending_flame',
            title: 'Epílogo: Senhor das Chamas',
            text: 'Você uniu a Coroa de Solstício ao poder vulcânico de Drakoria.',
          },
        },
      },
    };
  }

  return {
    currentNodeId: 'root',
    nodes: {
      root: {
        id: 'root',
        speaker: 'Malakor, o Arauto',
        role: 'Emissário de Drakoria',
        portraitKey: 'cultist',
        text: hasTruth
          ? `Então você passou pelo Espelho de Aldor, ${player.name}... Sabe que a Coroa não é uma bênção simples. Drakon aguarda no salão norte. Mostre se sua verdade resiste ao fogo!`
          : `Chegou longe, ${player.name}. Acha mesmo que o Rei Aldor era um santo? Drakon espera no salão do trono ao norte. Vença-o se tiver coragem!`,
        choices: [
          {
            label: '"Vim encerrar a era das sombras!" (+Valor)',
            nextNodeId: 'valor_go',
            grantTrait: 'valor',
          },
          {
            label: '"Eu investiguei o passado — sei o que você esconde." (+Astúcia)',
            nextNodeId: 'astucia_go',
            grantTrait: 'astucia',
          },
        ],
      },
      valor_go: {
        id: 'valor_go',
        speaker: 'Malakor, o Arauto',
        role: 'Emissário de Drakoria',
        portraitKey: 'cultist',
        text: 'Palavras firmes! Veremos se sua armadura aguenta o Sopro Dracônico.',
      },
      astucia_go: {
        id: 'astucia_go',
        speaker: 'Malakor, o Arauto',
        role: 'Emissário de Drakoria',
        portraitKey: 'cultist',
        text: 'Hah! Finalmente um herói que pensa além da espada. Siga em frente — Drakon respeita adversários lúcidos.',
      },
    },
  };
}
