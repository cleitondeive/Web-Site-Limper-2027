import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  MessageCircle,
  ShoppingBasket,
} from 'lucide-react';
import { BannerGuideStep, PromoBanner } from '../types/commerce';

export const DEFAULT_WHATSAPP_STEPS: BannerGuideStep[] = [
  {
    title: 'Adicione à Lista',
    description: 'Toque em "+ Na Cesta" nos galões 5L, 2L ou kits que você precisa.',
  },
  {
    title: 'Confira os Itens',
    description: 'Revise quantidades na sua cesta sem pagar nada antecipado.',
  },
  {
    title: 'Envie pelo WhatsApp',
    description: 'Com 1 clique a listagem chega pronta para nossa equipe atender você.',
  },
];

interface WhatsAppStepsBannerSlideProps {
  banner: PromoBanner;
  cartCount?: number;
  hasSliderArrows?: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

export const WhatsAppStepsBannerSlide: React.FC<WhatsAppStepsBannerSlideProps> = ({
  banner,
  cartCount = 0,
  hasSliderArrows = true,
  onPrimaryAction,
  onSecondaryAction,
}) => {
  const steps =
    Array.isArray(banner.steps) && banner.steps.length >= 3
      ? banner.steps.slice(0, 3)
      : [0, 1, 2].map((i) => ({
          title: banner.steps?.[i]?.title || DEFAULT_WHATSAPP_STEPS[i].title,
          description:
            banner.steps?.[i]?.description || DEFAULT_WHATSAPP_STEPS[i].description,
        }));

  const highlightParts = (
    banner.highlightNote || 'Sem taxa de envio · Sem compromisso · Varejo e Atacado'
  )
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3);

  const stepMeta = [
    {
      num: '01',
      icon: ShoppingBasket,
      badgeBg: 'bg-[#E3262E] text-white',
      iconBox: 'bg-rose-50 border-rose-200/80 text-[#E3262E]',
    },
    {
      num: '02',
      icon: ClipboardCheck,
      badgeBg: 'bg-[#12141A] text-[#FFBE00]',
      iconBox: 'bg-[#FFFBEB] border-amber-200 text-amber-700',
    },
    {
      num: '03',
      icon: MessageCircle,
      badgeBg: 'bg-[#15803D] text-white',
      iconBox: 'bg-emerald-50 border-emerald-200 text-[#15803D]',
    },
  ];

  return (
    <div className="bg-[#12141A] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Narrative Column */}
      <div
        className={`lg:col-span-5 p-4 sm:py-7 ${
          hasSliderArrows ? 'sm:px-14 lg:pl-14 lg:pr-7' : 'sm:px-8'
        } flex flex-col justify-center gap-3 border-b lg:border-b-0 lg:border-r border-white/10`}
      >
        <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-md bg-[#25D366]/15 border border-[#25D366]/35 text-[#4ADE80] font-mono text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{banner.badge || 'PEDIDO FÁCIL NO WHATSAPP · 100% GRATUITO'}</span>
        </div>

        <h2 className="font-display text-xl sm:text-2xl lg:text-[26px] font-black tracking-tight text-white leading-[1.16]">
          {banner.title ||
            'É simples: escolha seus produtos e envie a lista no WhatsApp sem custo algum'}
        </h2>

        <p className="text-xs sm:text-[13px] text-zinc-300 leading-relaxed">
          {banner.subtitle ||
            'Sem cadastro complicado e sem pagamento online obrigatório. Monte sua listagem em segundos e receba atendimento rápido direto no WhatsApp.'}
        </p>

        {highlightParts.length > 0 && (
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-zinc-200 pt-0.5">
            {highlightParts.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FFBE00] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2.5 bg-[#FFBE00] hover:bg-[#F59E0B] text-zinc-950 font-extrabold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <span>{banner.ctaText || 'Escolher Produtos no Catálogo'}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onSecondaryAction}
            className="px-4 py-2.5 bg-[#25D366] hover:bg-[#1FB858] text-zinc-950 font-extrabold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {cartCount > 0
                ? `${banner.secondaryCtaText || 'Enviar Lista no WhatsApp'} (${cartCount})`
                : banner.secondaryCtaText || 'Enviar Lista no WhatsApp'}
            </span>
          </button>
        </div>
      </div>

      {/* Right Interactive 3-Step Flow Canvas */}
      <div
        className={`lg:col-span-7 bg-gradient-to-br from-[#FFFDF5] via-[#FFFBEB] to-[#FEF3C7] text-zinc-950 p-4 sm:py-6 ${
          hasSliderArrows ? 'sm:px-14 lg:pl-6 lg:pr-14' : 'sm:px-7'
        } flex flex-col justify-between gap-3.5`}
      >
        {/* Top Explanatory Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200/90">
          <div>
            <span className="font-display text-xs sm:text-sm font-black uppercase tracking-wide text-zinc-950 block leading-tight">
              Como funciona em 3 passos simples
            </span>
            <span className="text-[11px] font-medium text-zinc-600">
              Rápido para casa, condomínio, clínica, lava-jato ou empresa
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#12141A] text-[#FFBE00] font-mono text-[10px] sm:text-[11px] font-extrabold tracking-wide tabular-nums shrink-0">
            R$ 0,00 PARA ENVIAR LISTA
          </span>
        </div>

        {/* 3 Connected Visual Steps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
          {steps.map((step, index) => {
            const meta = stepMeta[index] || stepMeta[0];
            const StepIcon = meta.icon;
            return (
              <div
                key={`wa-step-${index + 1}`}
                className="relative rounded-2xl bg-white border border-amber-200/90 p-3 sm:p-3.5 shadow-2xs flex md:flex-col items-start gap-3 md:gap-2"
              >
                <div className="flex items-center justify-between md:w-full gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-black tabular-nums ${meta.badgeBg}`}
                    >
                      {meta.num}
                    </span>
                    <div
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBox}`}
                    >
                      <StepIcon className="w-4 h-4 stroke-[2.2]" />
                    </div>
                  </div>
                  {index < 2 && (
                    <ChevronRight
                      aria-hidden="true"
                      className="hidden md:block w-4 h-4 text-amber-500/80 shrink-0"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-display text-[13px] sm:text-sm font-extrabold text-zinc-950 leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-[11px] text-zinc-600 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Live Confirmation Strip */}
        <div className="rounded-xl bg-[#12141A] text-white px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#25D366]/15 border border-[#25D366]/40 text-[#4ADE80] flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4" />
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-200 leading-snug">
              {cartCount > 0 ? (
                <>
                  Você já tem <strong className="text-[#FFBE00]">{cartCount} item(ns)</strong> na lista — envie agora pelo WhatsApp sem custo.
                </>
              ) : (
                <>
                  Sua listagem vai organizada com <strong className="text-[#FFBE00]">nome, volume e quantidade</strong> direto para o atendimento.
                </>
              )}
            </p>
          </div>
          <span className="self-start sm:self-center shrink-0 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4ADE80]">
            Sem Taxa · 100% Grátis
          </span>
        </div>
      </div>
    </div>
  );
};
