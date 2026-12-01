import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { GENERATED_IMAGES } from '../data/initialCatalog';
import { Product, PromoBanner, StoreSettings } from '../types/commerce';
import {
  formatCurrency,
  formatStoreWhatsAppDisplay,
  getEffectivePrice,
} from '../utils/commerce';
import { ProductImageWithFallback, ResponsiveBannerImage } from './CategoryIcon';
import { WhatsAppStepsBannerSlide } from './WhatsAppStepsBannerSlide';

interface BottomBannerSliderProps {
  banners: PromoBanner[];
  products: Product[];
  settings: StoreSettings;
  allCatalogPricesHidden: boolean;
  cartCount: number;
  onSelectCategory: (catId: string) => void;
  onSelectOffers: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenQuickOrderModal: () => void;
  onOpenAccountModal: () => void;
  onOpenCartOrWhatsApp: () => void;
}

export const BottomBannerSlider: React.FC<BottomBannerSliderProps> = ({
  banners,
  products,
  settings,
  allCatalogPricesHidden,
  cartCount,
  onSelectCategory,
  onSelectOffers,
  onSelectProduct,
  onAddToCart,
  onOpenQuickOrderModal,
  onOpenAccountModal,
  onOpenCartOrWhatsApp,
}) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const bottomOwnBanners = banners
    .filter((b) => b.slot === 'bottom_banner' && b.active)
    .sort((a, b) => a.order - b.order);

  const repeatedHeroBanners = banners
    .filter(
      (b) =>
        b.slot === 'hero_carousel' &&
        b.active &&
        Boolean(b.repeatInBottomSlider) &&
        !bottomOwnBanners.some((existing) => existing.id === b.id)
    )
    .sort((a, b) => a.order - b.order);

  const slides: PromoBanner[] = [
    ...bottomOwnBanners,
    ...repeatedHeroBanners,
  ];

  const totalSlides = slides.length;
  const safeIndex = totalSlides > 0 ? activeSlide % totalSlides : 0;
  const currentBanner = slides[safeIndex];

  useEffect(() => {
    if (isPaused || totalSlides <= 1) return;
    const timer = window.setTimeout(() => {
      setActiveSlide((prev) => (prev + 1) % totalSlides);
    }, 5800);
    return () => window.clearTimeout(timer);
  }, [isPaused, totalSlides, safeIndex]);

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (!currentBanner) {
    return null;
  }

  const hasArrows = totalSlides > 1;
  const bottomLinkedProducts = (currentBanner.featuredProductIds || [])
    .map((id) => products.find((p) => p.id === id && p.status === 'active'))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 2);

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative rounded-3xl overflow-hidden border border-zinc-200/90 shadow-sm bg-white"
    >
      {/* Desktop Left / Right Slider Controls */}
      {hasArrows && (
        <>
          <button
            type="button"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides)
            }
            aria-label="Banner inferior anterior"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-[#FFBE00] text-zinc-900 border border-zinc-200 shadow-md items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev + 1) % totalSlides)}
            aria-label="Próximo banner inferior"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-[#FFBE00] text-zinc-900 border border-zinc-200 shadow-md items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* SLIDE TYPE A: Creative 3-Step WhatsApp Free List Banner */}
      {currentBanner.theme === 'whatsapp_steps' && (
        <WhatsAppStepsBannerSlide
          banner={currentBanner}
          cartCount={cartCount}
          hasSliderArrows={hasArrows}
          onPrimaryAction={() => {
            if (currentBanner.linkedCategoryId) {
              onSelectCategory(currentBanner.linkedCategoryId);
            } else {
              onSelectOffers();
            }
            scrollToCatalog();
          }}
          onSecondaryAction={onOpenCartOrWhatsApp}
        />
      )}

      {/* SLIDE TYPE B: Standard Bottom Showcase Banner (dark_gold / yellow_red / crimson_wine / logistics_fleet) */}
      {currentBanner.theme !== 'whatsapp_steps' && (
        <div className="bg-gradient-to-r from-[#141416] via-[#1F2024] to-[#2B2E34] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div
            className={`lg:col-span-7 p-5 sm:py-9 ${
              hasArrows ? 'sm:px-14 lg:pl-14 lg:pr-8' : 'sm:p-10'
            } flex flex-col justify-center space-y-4`}
          >
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-md bg-[#FFBE00] text-zinc-950 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {currentBanner.badge ||
                  'AV. COUTO MAGALHÃES, 2820 · VÁRZEA GRANDE - MT'}
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {currentBanner.title}
            </h2>

            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-xl">
              {currentBanner.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (currentBanner.linkedCategoryId) {
                    onSelectCategory(currentBanner.linkedCategoryId);
                    scrollToCatalog();
                  } else {
                    onOpenQuickOrderModal();
                  }
                }}
                className="px-5 py-3 bg-[#FFBE00] hover:bg-[#F59E0B] text-zinc-950 font-extrabold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>
                  {currentBanner.ctaText || 'Abrir Compra Rápida por Lista'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {currentBanner.secondaryCtaText ? (
                <button
                  type="button"
                  onClick={onOpenCartOrWhatsApp}
                  className="px-5 py-3 bg-[#25D366] hover:bg-[#1FB858] text-zinc-950 font-extrabold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{currentBanner.secondaryCtaText}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAccountModal}
                  className="px-5 py-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm rounded-xl border border-white/15 cursor-pointer transition-colors"
                >
                  Cadastrar p/ Desconto Clube Limper
                </button>
              )}
            </div>
          </div>

          <div
            className={`lg:col-span-5 h-full bg-[#FFBE00] p-5 sm:py-8 ${
              hasArrows ? 'sm:px-14 lg:pl-7 lg:pr-14' : 'sm:p-8'
            } flex flex-col justify-between text-zinc-950`}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono uppercase font-black text-[#BA1826]">
                  OFERTAS DESTE BANNER
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-black leading-tight mt-0.5">
                  Destaques Selecionados
                </h3>
              </div>
              <div className="w-16 h-16 rounded-full bg-[#BA1826] text-white font-mono font-black text-xs flex flex-col items-center justify-center shrink-0 shadow-md text-center">
                {allCatalogPricesHidden ? (
                  <>
                    <span className="text-[9px] text-[#FFBE00]">LISTA</span>
                    <span className="text-[11px] leading-tight">WHATS</span>
                    <span className="text-[9px]">15 MIN</span>
                  </>
                ) : (
                  <>
                    <span>ATÉ</span>
                    <span className="text-base leading-none">25%</span>
                    <span className="text-[9px] text-[#FFBE00]">OFF</span>
                  </>
                )}
              </div>
            </div>

            {bottomLinkedProducts.length > 0 ? (
              <div className="my-4 space-y-2">
                {bottomLinkedProducts.map((prod) => (
                  <div
                    key={`bottom-banner-prod-${prod.id}`}
                    onClick={() => onSelectProduct(prod)}
                    className="rounded-2xl bg-white border border-amber-300 p-2.5 flex items-center justify-between gap-3 cursor-pointer hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-zinc-200 shrink-0 bg-zinc-50">
                        <ProductImageWithFallback
                          src={prod.imageUrl}
                          alt={prod.title}
                          volumeLabel={prod.volumeLabel}
                          variant="thumbnail"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs text-zinc-900 truncate">
                          {prod.title}
                        </div>
                        <div className="font-mono text-xs font-black text-[#E3262E]">
                          {settings.hideAllPrices || prod.showPrice === false
                            ? 'Sob Consulta'
                            : formatCurrency(getEffectivePrice(prod))}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToCart(prod);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-[#FFBE00] font-extrabold text-[11px] shrink-0 cursor-pointer"
                    >
                      + Na Cesta
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="my-4 rounded-2xl overflow-hidden h-36 bg-white border border-amber-300 flex items-center justify-between p-3 gap-3">
                <ResponsiveBannerImage
                  src={
                    currentBanner.imageUrl || GENERATED_IMAGES.bannerAutomotivo
                  }
                  alt={currentBanner.title}
                  variant="bannerThumb"
                  className="w-28 h-full object-cover rounded-xl shrink-0"
                />
                <div className="space-y-1 text-xs">
                  <div className="font-extrabold text-zinc-900">
                    Detergente c/ Cera 5L + Limpa Alumínio 5L + Gel Pneu
                  </div>
                  <p className="text-[11px] text-zinc-600">
                    Alto poder de espuma e brilho espelhado.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory('cat-automotiva');
                      scrollToCatalog();
                    }}
                    className="text-xs font-extrabold text-[#BA1826] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Ver Linha Automotiva</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="text-[11px] font-bold flex items-center justify-between border-t border-amber-500/40 pt-2.5">
              <span>Retirada Grátis em 15min</span>
              <span>
                Central:{' '}
                {settings.whatsappDisplay ||
                  formatStoreWhatsAppDisplay(settings.whatsappNumber) ||
                  '(65) 3029-6824'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Slider Navigation Strip (Dots + Mobile Arrows) */}
      {hasArrows && (
        <div className="py-2 sm:py-2.5 px-3 bg-white border-t border-zinc-100 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides)
            }
            aria-label="Slide anterior do banner inferior"
            className="sm:hidden w-7 h-7 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-[#FFBE00] text-zinc-800 flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-2">
            {slides.map((b, idx) => (
              <button
                key={`bottom-dot-${b.id}`}
                type="button"
                onClick={() => setActiveSlide(idx)}
                aria-label={`Ir para banner inferior ${idx + 1}: ${b.title}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  safeIndex === idx
                    ? 'w-6 bg-[#E3262E]'
                    : 'w-2 bg-zinc-300 hover:bg-zinc-400'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev + 1) % totalSlides)}
            aria-label="Próximo slide do banner inferior"
            className="sm:hidden w-7 h-7 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-[#FFBE00] text-zinc-800 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
