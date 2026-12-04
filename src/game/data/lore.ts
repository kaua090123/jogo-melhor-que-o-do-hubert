import type { NpcShopState, RegionId, RegionInfo } from '../types';

export const REGIONS: Record<RegionId, RegionInfo> = {
  vila_das_cinzas: {
    id: 'vila_das_cinzas',
    name: 'Vila das Cinzas',
    subtitle: 'Cidade murada e último refúgio sob o céu cinzento',
    ambientHex: '#6a727d',
    fogHex: '#737d8a',
    fogDensity: 0.0085,
  },
  floresta_enraizada: {
    id: 'floresta_enraizada',
    name: 'Floresta Enraizada',
    subtitle: 'Onde raízes corrompidas guardam o primeiro altar',
    ambientHex: '#1c261f',
    fogHex: '#152019',
    fogDensity: 0.02,
  },
  catacumbas_silencio: {
    id: 'catacumbas_silencio',
    name: 'Catacumbas do Silêncio',
    subtitle: 'Galerias de pedra onde os mortos perderam seus nomes',
    ambientHex: '#181a24',
    fogHex: '#10121a',
    fogDensity: 0.024,
  },
  fortaleza_rubra: {
    id: 'fortaleza_rubra',
    name: 'Fortaleza Rubra',
    subtitle: 'Muralhas de basalto marcadas pela chama antiga',
    ambientHex: '#2c1816',
    fogHex: '#241210',
    fogDensity: 0.018,
  },
};

export interface GuardianLore {
  index: number;
  name: string;
  title: string;
  region: string;
  weapon: string;
  mechanic: string;
  reward: string;
  status: 'Implementado' | 'Planejado';
  lore: string;
}

export const SEVEN_GUARDIANS: GuardianLore[] = [
  {
    index: 1,
    name: 'Vigia de Pedra',
    title: 'O Guardião que Dormia Sob as Raízes',
    region: 'Floresta Enraizada',
    weapon: 'Martelo Sísmico Colossal',
    mechanic: 'Ritual de 3 Almas da Natureza, pilares instáveis e núcleo exposto em 3 fases.',
    reward: 'Martelo do Coração Enraizado',
    status: 'Implementado',
    lore: 'Ergueu-se das raízes vivas para impedir que mortais alcançassem as fendas inferiores do selo.',
  },
  {
    index: 2,
    name: 'Vespera, A Dama do Silêncio',
    title: 'Guardiã das Catacumbas Sem Eco',
    region: 'Catacumbas do Silêncio',
    weapon: 'Alabarda de Sombra Fria',
    mechanic: 'Distorção sonora que silencia conjurações até que seus sinos sejam quebrados.',
    reward: 'Sino da Vigília Silenciosa',
    status: 'Planejado',
    lore: 'Selou os próprios ouvidos e memória para não ouvir o chamado do Primeiro Devorador.',
  },
  {
    index: 3,
    name: 'Kaelgor, Forjador da Brasa',
    title: 'O Colosso da Fortaleza Rubra',
    region: 'Fortaleza Rubra',
    weapon: 'Bigorna Acorrentada',
    mechanic: 'Chão vulcânico aquecido e golpes com ondas de escória.',
    reward: 'Coração de Basalto Vivo',
    status: 'Planejado',
    lore: 'Tentou reforjar o selo partido usando o próprio peito como fornalha.',
  },
  {
    index: 4,
    name: 'Aurelia das Estrelas Mortas',
    title: 'Oráculo da Torre Quebrada',
    region: 'Observatório Caído',
    weapon: 'Astrolábio Arcano',
    mechanic: 'Constelações giratórias e gravidade invertida.',
    reward: 'Lente do Céu Extinto',
    status: 'Planejado',
    lore: 'Testemunhou o exato instante em que as estrelas se apagaram sobre Eryndor.',
  },
  {
    index: 5,
    name: 'Thalor, Rei Afogado',
    title: 'Soberano do Lago de Cinza Líquida',
    region: 'Pântano Vítreo',
    weapon: 'Tridente de Sal Negro',
    mechanic: 'Marés crescentes que alteram velocidade e visibilidade na arena.',
    reward: 'Coroa Submersa',
    status: 'Planejado',
    lore: 'Afundou sua própria cidade para evitar que a praga alcançasse os portões centrais.',
  },
  {
    index: 6,
    name: 'Serafina Alada',
    title: 'Última Sentinela do Pináculo',
    region: 'Pináculo dos Ventos',
    weapon: 'Lanças de Tempestade',
    mechanic: 'Combate aéreo e descidas relâmpago com colunas de vento.',
    reward: 'Pena da Primeira Aurora',
    status: 'Planejado',
    lore: 'Suas asas carregam as últimas correntes elétricas limpas do mundo antigo.',
  },
  {
    index: 7,
    name: 'O Carcereiro Sem Nome',
    title: 'Selo Vivo do Abismo',
    region: 'Câmara do Primeiro Devorador',
    weapon: 'Correntes do Primeiro Pacto',
    mechanic: 'Espelha o estilo de combate do sobrevivente marcado pela Ruptura.',
    reward: 'Chave da Última Cinza',
    status: 'Planejado',
    lore: 'Guarda o segredo da ligação ancestral entre o protagonista e a Ruptura.',
  },
];

export const NPCS: Record<string, NpcShopState> = {
  mercador_cinzas: {
    npcId: 'mercador_cinzas',
    name: 'Aldric, o Mercador Errante',
    role: 'Mercado · Suprimentos',
    greeting: '“Fragmentos de Eryndor ainda compram aço e fôlego, viajante. Enquanto houver cinzas, há troca.”',
    loreLines: [
      'Os reis acreditaram que podiam extrair vida eterna do Primeiro Devorador. Quando o selo partiu, até a morte esqueceu como nos manter em paz.',
      'Se seguir para o norte, entrará na Floresta Enraizada. As criaturas de pedra lá guardam Almas da Natureza — dizem que o Altar exige três.',
    ],
    shopItemIds: ['elixir_mana', 'raiz_revigorante', 'frasco_cinza_extra', 'cinza_ferro', 'chave_catacumbas'],
  },
  ferreiro_cinzas: {
    npcId: 'ferreiro_cinzas',
    name: 'Bramm, Ferreiro da Vila',
    role: 'Forja · Armas & Escudos',
    greeting: '“O aço não mente como os governantes mentiram. Diga o que precisa erguer contra os colossos.”',
    loreLines: [
      'Martelos quebram pedra melhor que espadas leves. Mas nunca confie só na força bruta contra o Vigia — leia o recuo do braço dele.',
      'Equipar uma arma pesada muda seu ritmo inteiro. Sinta o peso antes de entrar em combate.',
    ],
    shopItemIds: ['espada_cinza', 'machado_ferro', 'martelo_ferro', 'espadão_basalto', 'escudo_ferro', 'escudo_torre'],
  },
  herbalista_cinzas: {
    npcId: 'herbalista_cinzas',
    name: 'Miriel, Herbalista',
    role: 'Mercado · Elixires & Ervas',
    greeting: '“As folhas da Floresta Enraizada sangram seiva verde desde que o Guardião adormeceu sobre elas.”',
    loreLines: [
      'Guarde seus bálsamos para as transições de fúria do Vigia. Quando o núcleo no peito dele brilhar forte, o chão inteiro treme.',
      'Você já esteve aqui antes da Ruptura, sabia? Seus olhos carregam a mesma marca dos sete selos.',
    ],
    shopItemIds: ['frasco_cinza_extra', 'elixir_mana', 'raiz_revigorante'],
  },
  comerciante_reliquias: {
    npcId: 'comerciante_reliquias',
    name: 'Vaelen das Relíquias',
    role: 'Mercado · Relíquias',
    greeting: '“Relíquias das Catacumbas e da Fortaleza Rubra... caras, pesadas, mas capazes de virar o destino.”',
    loreLines: [
      'O Primeiro Devorador não dorme mais em silêncio. Cada guardião caído libera um fio da verdade sobre por que você não pode morrer.',
    ],
    shopItemIds: ['lamina_silencio', 'arco_rubro', 'armadura_rubra', 'nucleo_cristal_verde', 'reliquia_primeiro_selo'],
  },
  taberneiro_cinzas: {
    npcId: 'taberneiro_cinzas',
    name: 'Garrick, o Taberneiro',
    role: 'Taberna O Último Braseiro · Rumores',
    greeting: '“Entre e aqueça as mãos. Aqui correm os últimos boatos das estradas além da ponte.”',
    loreLines: [
      'A grande ponte ao sul ligava Vila das Cinzas aos antigos vales mercantes antes das raízes engolirem o norte.',
      'Os guardas baixaram a grade do portão sul após os slimes invadirem a estrada. Se quiser passar lá fora, gire a manivela junto ao portão.',
      'Ao norte aguarda a Floresta Enraizada; ao oeste, as Catacumbas; ao leste, as fornalhas da Fortaleza Rubra.',
    ],
    shopItemIds: ['raiz_revigorante', 'elixir_mana', 'frasco_cinza_extra'],
  },
};

export const WORLD_INSCRIPTIONS: { id: string; title: string; text: string; x: number; z: number }[] = [
  {
    id: 'estela_ruptura',
    title: 'Estela da Primeira Ruptura',
    text: '“Antes dos reinos, sete guardiões selaram o Primeiro Devorador sob Eryndor. Quando os homens perfuraram o selo em busca da imortalidade, as estrelas se apagaram e os mortos retornaram sem memória.”',
    x: 6.5,
    z: -6.5,
  },
  {
    id: 'estela_vigia',
    title: 'Inscrição do Altar Enraizado',
    text: '“Três Almas da Natureza acordam aquele que dorme sob as raízes. Não o enfrente com pressa: seus golpes pesados anunciam a própria queda.”',
    x: 0,
    z: -36,
  },
  {
    id: 'estela_catacumbas',
    title: 'Tabuleta do Silêncio',
    text: '“Nas galerias ao oeste repousa aço forjado antes da queda. Somente quem observa os desvios encontra a sala selada.”',
    x: -31,
    z: -4,
  },
];

