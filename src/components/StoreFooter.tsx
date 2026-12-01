import React from 'react';
import {
  ArrowUpRight,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Category, StoreSettings } from '../types/commerce';
import { LIMPER_LOGO_URL } from '../data/initialCatalog';
import {
  buildStoreTelHref,
  buildStoreWhatsAppHref,
  formatStoreWhatsAppDisplay,
} from '../utils/commerce';

const DEFAULT_OFFICIAL_ADDRESS =
  'Av. Couto Magalhães, 2820 - Centro Norte, Várzea Grande - MT, 78110-400';
const DEFAULT_OFFICIAL_PHONE_RAW = '556530296824';
const DEFAULT_OFFICIAL_PHONE_DISPLAY = '(65) 3029-6824';

interface StoreFooterProps {
  settings: StoreSettings;
  categories: Category[];
  hideAllPrices?: boolean;
  onGoHome: () => void;
  onSelectOffers: () => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenMegaMenu: () => void;
  onOpenQuickOrder: () => void;
  onOpenOrders: () => void;
  onOpenAdmin: () => void;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({
  settings,
  categories,
  hideAllPrices = false,
  onGoHome,
  onSelectOffers,
  onSelectCategory,
  onOpenMegaMenu,
  onOpenQuickOrder,
  onOpenOrders,
  onOpenAdmin,
}) => {
  const resolvedAddress =
    settings.storeAddress?.trim() || DEFAULT_OFFICIAL_ADDRESS;
  const resolvedPhoneNumber =
    settings.whatsappNumber?.trim() || DEFAULT_OFFICIAL_PHONE_RAW;
  const resolvedPhoneDisplay =
    settings.whatsappDisplay?.trim() ||
    formatStoreWhatsAppDisplay(resolvedPhoneNumber) ||
    DEFAULT_OFFICIAL_PHONE_DISPLAY;
  const storeName = settings.storeName?.trim() || 'Limper MT';
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    resolvedAddress
  )}`;

  const visibleCategories = [...categories].sort((a, b) => a.order - b.order);
  const currentYear = new Date().getFullYear();

  const scrollToSection = (sectionId: string) => {
    onGoHome();
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <footer
      aria-label="Rodapé institucional Limper MT"
      className="bg-[#12141A] text-zinc-300 border-t-[3px] border-[#FFBE00] pt-12 pb-24 md:pb-10 tracking-[0.01em] [word-spacing:0.04em] no-print"
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6">
        {/* Main 4-Column Architectural Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1: Brand Lockup (Logo + MT Mark) & Positioning */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              title="Voltar para o Início · Limper MT"
              aria-label="Limper MT Produtos de Limpeza - Voltar ao topo"
              className="group inline-flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl shadow-sm hover:shadow-md active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFBE00]"
            >
              <img
                src={LIMPER_LOGO_URL}
                alt="Limper MT"
                loading="lazy"
                decoding="async"
                className="h-7 sm:h-8 w-auto object-contain"
              />
              <span className="font-display text-[11px] font-extrabold uppercase tracking-wider text-zinc-950 bg-[#FFBE00] group-hover:bg-[#E3262E] group-hover:text-white px-1.5 py-0.5 rounded-md transition-colors">
                MT
              </span>
            </button>

            <div className="space-y-2">
              <h2 className="font-display text-base font-extrabold text-white tracking-normal">
                {storeName} · Catálogo Express & Delivery
              </h2>
              <p className="text-[13px] leading-relaxed text-zinc-300/85 max-w-md tracking-[0.01em]">
                Soluções profissionais e residenciais Quimiprol para limpeza
                pesada, lavanderia, aromas e estética automotiva. Retirada
                rápida em 15 minutos no balcão ou entrega ágil em Várzea Grande,
                Cuiabá e Mato Grosso.
              </p>
            </div>

            <div className="pt-1 flex items-start gap-2.5 text-xs text-zinc-300">
              <Clock className="w-4 h-4 text-[#FFBE00] shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-bold text-white block">
                  Horário de Atendimento
                </span>
                <span className="text-zinc-400">
                  Segunda a Sexta: 07h30 às 18h00 · Sábado: 07h30 às 13h00
                </span>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Navigation */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#FFBE00] mb-4">
              Navegação
            </h3>
            <ul className="space-y-2.5 text-[13px]">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onGoHome();
                    if (typeof window !== 'undefined') {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
                >
                  Início & Destaques
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectOffers();
                    setTimeout(() => {
                      document
                        .getElementById('catalogo')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }, 60);
                  }}
                  className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
                >
                  {hideAllPrices ? 'Linhas em Destaque' : 'Ofertas Limper'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('kits-limper')}
                  className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
                >
                  Kits & Combos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('logistica-limper')}
                  className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
                >
                  Logística & Frete MT
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenQuickOrder}
                  className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
                >
                  Compra Rápida / Diluição
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
                >
                  Acompanhar Pedidos
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Dynamic Categories (All active departments synced with Admin) */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#FFBE00] mb-4">
              Departamentos
            </h3>
            <ul
              className={
                visibleCategories.length > 8
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-y-2 gap-x-3 text-[13px]'
                  : 'space-y-2.5 text-[13px]'
              }
            >
              {visibleCategories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      setTimeout(() => {
                        document
                          .getElementById('catalogo')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }, 60);
                    }}
                    className="text-zinc-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer text-left leading-snug"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={onOpenMegaMenu}
                  className="text-[#FFBE00] hover:text-amber-300 font-semibold hover:underline underline-offset-4 transition-colors cursor-pointer text-left inline-flex items-center gap-1"
                >
                  <span>Todas as linhas</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Official Store Address, Phone & Direct WhatsApp */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#FFBE00]">
              Loja Física & Atendimento
            </h3>

            <div className="space-y-3.5 text-[13px]">
              {/* Official Address -> Google Maps */}
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-3 text-zinc-300 hover:text-white transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#FFBE00] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="block font-bold text-white">
                    Endereço Oficial · Retirada 15min
                  </span>
                  <span className="block text-zinc-300 group-hover:text-white transition-colors">
                    {resolvedAddress}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFBE00] group-hover:underline mt-0.5">
                    <span>Abrir rota no Google Maps</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>

              {/* Official Telephone */}
              <a
                href={buildStoreTelHref(resolvedPhoneNumber)}
                className="group flex items-center gap-3 text-zinc-300 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 text-[#FFBE00] shrink-0" />
                <div>
                  <span className="block text-xs text-zinc-400">
                    Telefone / Central de Atendimento
                  </span>
                  <span className="font-mono text-sm font-bold text-white tabular-nums group-hover:text-[#FFBE00] transition-colors">
                    {resolvedPhoneDisplay}
                  </span>
                </div>
              </a>

              {/* Direct WhatsApp CTA */}
              <div className="pt-1">
                <a
                  href={buildStoreWhatsAppHref(resolvedPhoneNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1FA855] text-zinc-950 font-extrabold text-xs transition-colors shadow-sm whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 fill-zinc-950 shrink-0" />
                  <span>WhatsApp: {resolvedPhoneDisplay}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Hairline Legal & Restricted Access Bar */}
        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 leading-relaxed">
            <span className="inline-flex items-center gap-1.5 text-zinc-200 font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#FFBE00] shrink-0" />
              <span>
                © {currentYear} {storeName} Produtos de Limpeza
              </span>
            </span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>Várzea Grande & Cuiabá — MT</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>
              {hideAllPrices
                ? 'Orçamentos e pedidos integrados via WhatsApp'
                : 'PIX sem taxas, Cartão e Dinheiro na retirada ou entrega'}
            </span>
          </div>

          <a
            href="#admin"
            onClick={(e) => {
              e.preventDefault();
              if (typeof window !== 'undefined') {
                window.location.hash = 'admin';
              }
              onOpenAdmin();
            }}
            title="Acesso restrito para equipe Limper MT"
            aria-label="Área Restrita - Acesso Administrativo"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/[0.03] text-zinc-300 hover:text-white hover:border-[#FFBE00]/60 hover:bg-white/[0.08] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5 text-[#FFBE00]" />
            <span>Área Restrita</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
