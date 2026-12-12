import { Timestamp } from 'firebase/firestore';
import type { Category, Product, SiteSettings } from './types';

export const BRAND_ASSETS = {
  posterVlog: '/assets/aistudio/WhatsApp_Image_2026-11-20_at_16.22.18_1cb8d801.jpeg',
  posterObra: '/assets/aistudio/WhatsApp_Image_2026-11-20_at_16.22.18__1__6875a301.jpeg',
  houseFacade: '/assets/aistudio/WhatsApp_Image_2026-12-12_at_09.47.20_7b583bbe.jpeg',
} as const;

export const DELIVERY_ADDRESS = {
  street: 'Rua Oswaldo Bruno Jaquete, 141',
  neighborhood: 'Jardim Olimpia',
  cep: '17208-650',
  fullText: 'Rua Oswaldo Bruno Jaquete, 141 - Jardim Olimpia - CEP: 17208-650',
} as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroTitle: 'FINALMENTE O CAIO SAIU DA CASA DA MÃE! 🏠🎉',
  heroSubtitle:
    'A casa própria chegou, mas os móveis ainda não! 😂 Agora preciso da sua ajuda para completar essa missão e sobreviver à vida adulta.',
  heroSlogan: 'A obra acabou. Agora falta mobiliar!',
  heroCtaLabel: 'QUERO AJUDAR O CAIO 🎁',
  bannerTitle: 'OPERAÇÃO CASA DO LEVI!',
  bannerSubtitle: 'A obra terminou, mas a missão de montar a casa está só começando!',
  whatsappNumber: '5514981993334',
  pixWhatsappMessage: 'Oi, vou te presentear com Pix, me envia a chave.',
  reservationHours: 48,
  instagramHandle: 'casadolevi',
  instagramUrl: 'https://www.instagram.com/casadolevii/',
  manualInstagramPosts: [],
  progressMessages: {
    p0: 'A casa tá no eco ainda! 😂 Qualquer ajuda já salva o Caio da vida adulta!',
    p25: 'Começou a criar cara de lar! Já não preciso comer no chão!',
    p50: 'Metade da missão concluída! A sobrevivência na vida adulta está ficando real!',
    p75: 'Quase lá! Já dá pra chamar os amigos pro café sem sentar em caixa de papelão!',
    p100: 'MISSÃO CUMPRIDA! 🎉 Casa do Levi montada graças a pessoas incríveis!',
  },
  customLogoUrl: '',
};

export const INITIAL_CATEGORIES_SEED: Array<{
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
}> = [
  {
    id: 'cozinha-e-eletrodomesticos',
    name: 'Cozinha e eletrodomésticos',
    slug: 'cozinha-e-eletrodomesticos',
    description: 'Itens essenciais para sair do miojo e cozinhar de verdade.',
    displayOrder: 1,
  },
  {
    id: 'sala',
    name: 'Sala',
    slug: 'sala',
    description: 'Conforto para receber amigos, maratonar séries e descansar.',
    displayOrder: 2,
  },
  {
    id: 'quarto',
    name: 'Quarto',
    slug: 'quarto',
    description: 'Tudo para recarregar as energias depois da obra.',
    displayOrder: 3,
  },
  {
    id: 'banheiro',
    name: 'Banheiro',
    slug: 'banheiro',
    description: 'Detalhes práticos que fazem diferença todo dia.',
    displayOrder: 4,
  },
  {
    id: 'lavanderia',
    name: 'Lavanderia',
    slug: 'lavanderia',
    description: 'Sobrevivência básica de roupa limpa na vida adulta.',
    displayOrder: 5,
  },
  {
    id: 'organizacao-e-limpeza',
    name: 'Organização e limpeza',
    slug: 'organizacao-e-limpeza',
    description: 'Para manter a casa nova sempre em ordem.',
    displayOrder: 6,
  },
  {
    id: 'utensilios-domesticos',
    name: 'Utensílios domésticos',
    slug: 'utensilios-domesticos',
    description: 'Panelas, talheres, potes e salvadores do dia a dia.',
    displayOrder: 7,
  },
  {
    id: 'outros',
    name: 'Outros',
    slug: 'outros',
    description: 'Ferramentas, decoração e itens especiais da Casa do Levi.',
    displayOrder: 8,
  },
];

export function buildDefaultCategories(): Category[] {
  const now = Timestamp.now();
  return INITIAL_CATEGORIES_SEED.map((c) => ({
    ...c,
    active: true,
    createdAt: now,
    updatedAt: now,
  }));
}

/**
 * Clearly identified demonstration items displayed ONLY when no real products
 * exist in Firestore yet. Does NOT invent real brands, models, or store ads.
 */
export function buildDemoProducts(): Product[] {
  const now = Timestamp.now();
  return [
    {
      id: 'demo-air-fryer',
      name: 'Fritadeira Elétrica sem Óleo (Item de Demonstração)',
      brand: 'Definir no painel /admin',
      model: 'Modelo demonstrativo — substitua pelo anúncio real',
      color: 'Preto / Inox (Exemplo)',
      specs: 'Capacidade e voltagem a definir pelo administrador no painel /admin.',
      description:
        'Exemplo demonstrativo para exibir como um item disponível aparece na lista da Casa do Levi. Cadastre seus produtos reais em /admin.',
      imageUrl: '',
      categoryId: 'cozinha-e-eletrodomesticos',
      estimatedPrice: 399,
      mercadoLivreUrl: '',
      status: 'available',
      displayOrder: 1,
      isDemo: true,
      activeReservationId: null,
      reservedUntil: null,
      receivedAt: null,
      publicGiverName: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-jogo-panelas',
      name: 'Conjunto de Panelas Antiaderentes (Item de Demonstração)',
      brand: 'Definir no painel /admin',
      model: 'Modelo demonstrativo — substitua pelo anúncio real',
      color: 'Grafite (Exemplo)',
      specs: 'Quantidade de peças e compatibilidade com fogão configuráveis no /admin.',
      description:
        'Item de demonstração mostrando o formato de card da categoria Utensílios domésticos.',
      imageUrl: '',
      categoryId: 'utensilios-domesticos',
      estimatedPrice: 289,
      mercadoLivreUrl: '',
      status: 'available',
      displayOrder: 2,
      isDemo: true,
      activeReservationId: null,
      reservedUntil: null,
      receivedAt: null,
      publicGiverName: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-aspirador',
      name: 'Aspirador de Pó Vertical (Item de Demonstração)',
      brand: 'Definir no painel /admin',
      model: 'Modelo demonstrativo — substitua pelo anúncio real',
      color: 'Cinza / Preto (Exemplo)',
      specs: 'Potência e voltagem configuráveis pelo administrador.',
      description:
        'Exemplo demonstrativo de como fica um item da categoria Organização e limpeza na lista.',
      imageUrl: '',
      categoryId: 'organizacao-e-limpeza',
      estimatedPrice: 249,
      mercadoLivreUrl: '',
      status: 'available',
      displayOrder: 3,
      isDemo: true,
      activeReservationId: null,
      reservedUntil: null,
      receivedAt: null,
      publicGiverName: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-jogo-toalhas',
      name: 'Jogo de Toalhas de Banho (Item de Demonstração)',
      brand: 'Definir no painel /admin',
      model: 'Modelo demonstrativo — substitua pelo anúncio real',
      color: 'Neutro (Exemplo)',
      specs: '100% algodão — especificações editáveis no painel /admin.',
      description:
        'Exemplo demonstrativo de como um presente já recebido (“JÁ GANHEI! 🎉”) é exibido na vitrine pública.',
      imageUrl: '',
      categoryId: 'banheiro',
      estimatedPrice: 159,
      mercadoLivreUrl: '',
      status: 'received',
      displayOrder: 4,
      isDemo: true,
      activeReservationId: null,
      reservedUntil: null,
      receivedAt: now,
      publicGiverName: 'Exemplo de Presenteador',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function buildPixWhatsAppUrl(whatsappNumber: string, message: string): string {
  const digitsOnly = whatsappNumber.replace(/\D/g, '') || '5514981993334';
  const text = message.trim() || DEFAULT_SITE_SETTINGS.pixWhatsappMessage;
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(text)}`;
}

export function formatCurrencyBRL(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return 'Valor a consultar';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function getProgressMessage(percentage: number, settings: SiteSettings): string {
  const m = settings.progressMessages;
  if (percentage >= 100) return m.p100;
  if (percentage >= 75) return m.p75;
  if (percentage >= 50) return m.p50;
  if (percentage >= 25) return m.p25;
  return m.p0;
}

export function normalizeInstagramHandle(raw?: string | null): string {
  const cleaned = (raw || '').trim().replace(/^@+/, '');
  if (!cleaned || cleaned.toLowerCase() === 'casadolevii') {
    return 'casadolevi';
  }
  return cleaned;
}

export function normalizeInstagramUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || /^https?:\/\/(www\.)?instagram\.com\/casadolevi\/?$/i.test(trimmed)) {
    return 'https://www.instagram.com/casadolevii/';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to canonical Instagram URL
  }
  return 'https://www.instagram.com/casadolevii/';
}
