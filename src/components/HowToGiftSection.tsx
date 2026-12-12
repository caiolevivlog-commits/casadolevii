import React from 'react';
import { ExternalLink, MessageCircle, ShoppingBag, Store } from 'lucide-react';
import { buildPixWhatsAppUrl } from '../lib/constants';
import type { SiteSettings } from '../lib/types';
import { DeliveryAddressBox } from './DeliveryAddressBox';

interface HowToGiftSectionProps {
  settings: SiteSettings;
}

export const HowToGiftSection: React.FC<HowToGiftSectionProps> = ({ settings }) => {
  const pixUrl = buildPixWhatsAppUrl(settings.whatsappNumber, settings.pixWhatsappMessage);

  return (
    <section id="como-funciona" className="py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 space-y-2">
          <p className="text-xs font-bold tracking-wide text-[#276C79]">
            Três jeitos simples, sem burocracia
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171923]">
            VOCÊ ESCOLHE COMO QUER ME AJUDAR! 💙
          </h2>
          <p className="text-sm sm:text-base text-[#171923]/75 leading-relaxed">
            O site não tem carrinho nem cobrança online — você escolhe a forma mais prática e segura
            para você.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Modalidade 1 — Mercado Livre */}
          <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#FFBF27] text-[#171923] flex items-center justify-center border border-[#171923]/10">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-[#171923]/55">01. Compra direta</p>
              <h3 className="font-display text-xl font-bold text-[#171923]">
                Comprar no Mercado Livre
              </h3>
              <p className="text-sm text-[#171923]/75 leading-relaxed">
                Cada item da lista leva você direto para o anúncio exato cadastrado pelo Caio em uma
                nova aba. Antes de finalizar, você pode reservar o presente por{' '}
                {settings.reservationHours}h para ninguém comprar igual!
              </p>
            </div>
            <div className="pt-6">
              <a
                href="#presentes"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f0b018] transition-colors"
              >
                COMPRAR NO MERCADO LIVRE
              </a>
            </div>
          </div>

          {/* Modalidade 2 — Outra loja */}
          <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#F46B35]/15 text-[#F46B35] flex items-center justify-center">
                <Store className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-[#171923]/55">02. Loja da sua preferência</p>
              <h3 className="font-display text-xl font-bold text-[#171923]">
                Vou comprar em outra loja
              </h3>
              <p className="text-sm text-[#171923]/75 leading-relaxed">
                Você pode comprar onde preferir! Só peço que respeite a marca, o modelo, a cor e as
                especificações do produto escolhido. 💙 Reserve o item por{' '}
                {settings.reservationHours} horas para garantir exclusividade.
              </p>
            </div>
            <div className="pt-6">
              <a
                href="#presentes"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] transition-colors"
              >
                VOU COMPRAR EM OUTRA LOJA
              </a>
            </div>
          </div>

          {/* Modalidade 3 — Pix via WhatsApp */}
          <div className="bg-[#276C79] text-[#FFFDF8] border border-[#276C79] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#FFFDF8]/15 text-[#FFBF27] flex items-center justify-center">
                <MessageCircle className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-[#FFBF27]">03. Contribuição livre</p>
              <h3 className="font-display text-xl font-bold text-[#FFFDF8]">Pix via WhatsApp</h3>
              <p className="text-sm text-[#FFFDF8]/85 leading-relaxed">
                Prefere ajudar com qualquer valor no Pix? Por segurança, não exibimos dados
                bancários aqui no site. Clique abaixo para abrir o WhatsApp com a mensagem já pronta
                e pedir a chave direto pro Caio.
              </p>
            </div>
            <div className="pt-6">
              <a
                href={pixUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f2b118] transition-colors"
              >
                QUERO PRESENTEAR COM PIX 💚
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>

        <DeliveryAddressBox variant="banner" />
      </div>
    </section>
  );
};
