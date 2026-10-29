// ============================================================================
// CARNAMAL HUB — CONSTANTES DE TEXTURAS, IMAGENS E CONFIGURAÇÃO TEMÁTICA
// Edite facilmente as URLs abaixo para trocar texturas, molduras e cartazes.
// ============================================================================

export const CARNAMAL_ASSETS = {
  // Moldura de cartaz antigo de circo (arlequim + pergaminho desgastado) enviada pelo usuário
  POSTER_FRAME_URL: "/assets/aistudio/3_Sem_T_tulo_20261024113558_d9c14170.png",

  // Textura SVG inline de granulação de filme antigo / papel envelhecido (sem dependências externas)
  FILM_GRAIN_SVG_DATA_URI:
    "data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.9'/%3E%3C/svg%3E",

  // Textura SVG de riscos, rachaduras e manchas sutis de papel antigo
  PAPER_SCRATCHES_SVG_DATA_URI:
    "data:image/svg+xml,%3Csvg width='320' height='320' viewBox='0 0 320 320' xmlns='http://www.w3.org/2000/svg'%3E%3Cg stroke='%23232323' stroke-width='0.6' fill='none' opacity='0.22'%3E%3Cpath d='M12 44 C 55 48, 70 39, 118 52'/%3E%3Cpath d='M240 18 C 255 64, 249 88, 268 124'/%3E%3Cpath d='M48 260 L 95 248 L 112 255'/%3E%3Cpath d='M190 210 C 212 225, 245 218, 285 240'/%3E%3Cpath d='M82 140 L 106 168'/%3E%3C/g%3E%3C/svg%3E",
};

export interface ScatteredStarConfig {
  id: string;
  top: string;
  left: string;
  size: number;
  color: "red" | "blue" | "gold";
  delay: string;
  duration: string;
  rotation: number;
  /** Uma estrela quebrada/apagada no padrão para criar estranhamento sutil */
  isBrokenOrMissing?: boolean;
}

export const CARNAMAL_SCATTERED_STARS: ScatteredStarConfig[] = [
  { id: "st-1", top: "6%", left: "8%", size: 18, color: "gold", delay: "0.2s", duration: "4.2s", rotation: -12 },
  { id: "st-2", top: "11%", left: "88%", size: 22, color: "red", delay: "1.4s", duration: "5.1s", rotation: 18 },
  { id: "st-3", top: "19%", left: "15%", size: 14, color: "blue", delay: "2.7s", duration: "3.8s", rotation: 8 },
  { id: "st-4", top: "24%", left: "93%", size: 16, color: "gold", delay: "0.9s", duration: "4.6s", rotation: -22 },
  { id: "st-5", top: "36%", left: "4%", size: 20, color: "red", delay: "3.1s", duration: "5.4s", rotation: 14 },
  // Estrela rachada/apagada propositalmente ("algo está errado aqui")
  { id: "st-6", top: "42%", left: "91%", size: 21, color: "red", delay: "0s", duration: "7s", rotation: 33, isBrokenOrMissing: true },
  { id: "st-7", top: "54%", left: "6%", size: 15, color: "gold", delay: "1.8s", duration: "4.0s", rotation: -9 },
  { id: "st-8", top: "63%", left: "94%", size: 19, color: "blue", delay: "2.2s", duration: "4.9s", rotation: 21 },
  { id: "st-9", top: "74%", left: "9%", size: 17, color: "blue", delay: "0.6s", duration: "5.2s", rotation: -16 },
  { id: "st-10", top: "82%", left: "89%", size: 23, color: "gold", delay: "3.5s", duration: "4.4s", rotation: 11 },
  { id: "st-11", top: "91%", left: "18%", size: 16, color: "red", delay: "1.1s", duration: "3.9s", rotation: -19 },
  { id: "st-12", top: "89%", left: "78%", size: 15, color: "blue", delay: "2.9s", duration: "4.7s", rotation: 7 },
];

export interface CarnivalAttractionCard {
  id: string;
  ticketCode: string;
  title: string;
  subtitle: string;
  description: string;
  sinisterWhisper: string;
  rollFormula: string;
  rollLabel: string;
  tiltDeg: number;
  pinType: "pin-red" | "pin-gold" | "tape";
  accentColor: "red" | "blue" | "gold";
  hasCornerStain?: boolean;
}

export const CARNAMAL_ATTRACTIONS: CarnivalAttractionCard[] = [
  {
    id: "carrossel",
    ticketCode: "BILHETE Nº 013",
    title: "Carrossel dos Sussurros",
    subtitle: "Atração Principal · Setor Norte",
    description:
      "Cavalos de madeira descascada giram ao som de um órgão a vapor desafinado. Mesmo com os geradores desligados há vinte anos, a música recomeça às 03h13.",
    sinisterWhisper: "Não suba no cavalo de olhos vermelhos. Ele ainda respira.",
    rollFormula: "1d20+INT",
    rollLabel: "Investigar Órgão (1d20+INT)",
    tiltDeg: -1.1,
    pinType: "pin-red",
    accentColor: "red",
    hasCornerStain: true,
  },
  {
    id: "espelhos",
    ticketCode: "BILHETE Nº 027",
    title: "Labirinto dos Espelhos",
    subtitle: "Galeria Ilusória · Setor Leste",
    description:
      "Centenas de espelhos côncavos cobertos de poeira e marcas de mãos infantis. O seu reflexo demora dois segundos a mais para piscar do que você.",
    sinisterWhisper: "Se o seu reflexo sorrir primeiro, feche os olhos imediatamente.",
    rollFormula: "1d20+SAN",
    rollLabel: "Teste de Sanidade (1d20+SAN)",
    tiltDeg: 0.9,
    pinType: "tape",
    accentColor: "blue",
  },
  {
    id: "picadeiro",
    ticketCode: "BILHETE Nº 001",
    title: "O Grande Picadeiro Central",
    subtitle: "Tenda Mestra · Acesso Restrito",
    description:
      "Lona listrada em vermelho-tijolo e creme marcada por queimaduras antigas. No centro da serragem úmida, um microfone enferrujado aguarda o Mestre de Cerimônias.",
    sinisterWhisper: "O espetáculo nunca terminou. A plateia só mudou de forma.",
    rollFormula: "1d20+OCU",
    rollLabel: "Sentir Presença (1d20+OCU)",
    tiltDeg: -0.7,
    pinType: "pin-gold",
    accentColor: "gold",
    hasCornerStain: true,
  },
  {
    id: "tiro-alvo",
    ticketCode: "BILHETE Nº 044",
    title: "Barraca da Sorte & Prêmios",
    subtitle: "Alameda das Lanternas · Setor Sul",
    description:
      "Pelúcias mofadas penduradas em ganchos de ferro e patos metálicos que caminham em trilhos enferrujados. Cada prêmio carrega um objeto deixado por antigos visitantes.",
    sinisterWhisper: "Alguns prêmios nas prateleiras têm documentos de identidade no bolso.",
    rollFormula: "1d20+AGL",
    rollLabel: "Teste de Pontaria (1d20+AGL)",
    tiltDeg: 1.2,
    pinType: "tape",
    accentColor: "red",
  },
];
