import React from "react";
import type { MaskDefinition } from "../types/masks";
import { formatMaskModifierBadge } from "../utils/masks";
import { formatPdiModifierChips } from "../utils/pdi";
import { MaskTabIcon } from "./MaskIcons";
import maskPaperBloodUrl from "../assets/images/mask_paper_blood_stain_1797391663260.jpg";

interface SheetMasksSectionProps {
  masks: MaskDefinition[];
  activeMaskId: string | null;
  isTransitioning?: boolean;
  isMaster?: boolean;
  onToggleMask: (maskId: string) => void;
}

export const SheetMasksSection: React.FC<SheetMasksSectionProps> = React.memo(
  function SheetMasksSection({
    masks,
    activeMaskId,
    isTransitioning = false,
    isMaster = false,
    onToggleMask,
  }) {
    if (masks.length === 0) {
      if (!isMaster) return null;
      return (
        <section
          data-testid="sheet-masks-section"
          className="section mt-2"
          aria-label="Máscaras Equipadas"
        >
          <div className="section-title">
            <span className="inline-flex items-center gap-2">
              <MaskTabIcon size={15} className="text-[#c81e24]" />
              <span>Máscaras</span>
            </span>
          </div>
          <div className="px-3 py-4 border border-dashed border-[#262634] bg-[#0e0e14]/75 text-center font-mono text-[11px] text-[#7a7b88] uppercase tracking-wider">
            Nenhuma máscara cadastrada no painel do Mestre
          </div>
        </section>
      );
    }

    return (
      <section
        data-testid="sheet-masks-section"
        className="section mt-2"
        aria-label="Máscaras Equipadas"
      >
        <div className="section-title flex-wrap">
          <span className="inline-flex items-center gap-2">
            <MaskTabIcon size={15} className="text-[#c81e24]" />
            <span>Máscaras</span>
          </span>
          <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.18em] text-[#9b9caa]">
            {activeMaskId
              ? "Identidade Ativa"
              : `${masks.length} disponível${masks.length > 1 ? "is" : ""}`}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {masks.map((mask, idx) => {
            const isActive = activeMaskId === mask.id;
            const hpBadge = formatMaskModifierBadge("HP", mask.hpModifier);
            const smBadge = formatMaskModifierBadge("SM", mask.smModifier);
            const statChips = formatPdiModifierChips(mask.statModifiers);
            const ritualsCount =
              mask.ritualLibraryIds.length + mask.customRituals.length;
            const skillsCount =
              mask.skillLibraryIds.length + mask.exclusiveSkills.length;

            const metaParts: string[] = [];
            if (hpBadge) metaParts.push(hpBadge);
            if (smBadge) metaParts.push(smBadge);
            for (const chip of statChips) {
              metaParts.push(chip.label);
            }
            if (ritualsCount > 0) {
              metaParts.push(
                `${ritualsCount} ${ritualsCount === 1 ? "ritual" : "rituais"}`,
              );
            }
            if (skillsCount > 0) {
              metaParts.push(
                `${skillsCount} ${skillsCount === 1 ? "skill" : "skills"}`,
              );
            }

            const flipTexture = idx % 2 === 1;
            const verticalOffset = `${(idx * 17) % 36}%`;

            return (
              <div
                key={mask.id}
                data-testid={`sheet-mask-card-${mask.id}`}
                data-mask-active={isActive ? "true" : "false"}
                className={`mask-document-card px-3 sm:px-3.5 py-2 sm:py-2.5 ${
                  isActive ? "mask-document-card-active" : ""
                }`}
              >
                {/* Textura real de papel envelhecido manchado com sangue coagulado */}
                <img
                  src={maskPaperBloodUrl}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                  style={{
                    objectPosition: `50% ${verticalOffset}`,
                    transform: flipTexture ? "scaleX(-1) translateZ(0)" : "translateZ(0)",
                    opacity: isActive ? 0.94 : 0.86,
                  }}
                />
                {/* Sutil camada de leitura central para contraste nítido da tinta escura */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: isActive
                      ? "linear-gradient(90deg, rgba(226,212,196,0.34) 0%, rgba(236,225,210,0.68) 28%, rgba(236,225,210,0.64) 72%, rgba(210,192,175,0.32) 100%)"
                      : "linear-gradient(90deg, rgba(232,222,205,0.44) 0%, rgba(240,232,217,0.72) 28%, rgba(240,232,217,0.68) 72%, rgba(224,212,194,0.38) 100%)",
                  }}
                />

                <div className="relative z-10 flex items-center gap-2.5 sm:gap-3">
                  {/* Identidade da máscara (nome + descrição + intenção + buffs) */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-serif font-black uppercase tracking-[0.04em] text-[17px] sm:text-[20px] leading-none text-[#090809] truncate">
                        {mask.name}
                      </h3>
                      {isActive && (
                        <span className="font-mono text-[8.5px] font-black uppercase tracking-[0.18em] px-1.5 py-0.5 bg-[#4d060b] text-[#f5ebe0] border border-[#1f0204] leading-none">
                          ATIVA
                        </span>
                      )}
                    </div>

                    {mask.description.trim() !== "" && (
                      <p className="mt-0.5 text-[11px] sm:text-[12px] leading-tight text-[#1f1916] font-medium line-clamp-1">
                        {mask.description}
                      </p>
                    )}

                    {mask.killerIntent.trim() !== "" && (
                      <p className="mt-0.5 text-[10px] leading-tight italic text-[#4c0a0f] font-serif line-clamp-1">
                        “{mask.killerIntent}”
                      </p>
                    )}

                    {metaParts.length > 0 && (
                      <div className="mt-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#3a2822] leading-tight tabular-nums truncate">
                        {metaParts.join(" · ")}
                      </div>
                    )}
                  </div>

                  {/* Botão compacto de ativação/desativação ON / OFF */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    aria-label={
                      isActive
                        ? `Desativar máscara ${mask.name}`
                        : `Ativar máscara ${mask.name}`
                    }
                    disabled={isTransitioning}
                    data-testid={`sheet-mask-toggle-${mask.id}`}
                    onClick={() => onToggleMask(mask.id)}
                    className={`shrink-0 min-w-[68px] sm:min-w-[86px] h-[44px] px-2.5 sm:px-3 border-2 rounded-none font-serif font-black uppercase tracking-[0.14em] text-[13px] sm:text-[15px] transition-colors duration-150 cursor-pointer touch-manipulation select-none disabled:opacity-60 disabled:cursor-wait ${
                      isActive
                        ? "bg-[#8f1018] hover:bg-[#a81620] text-[#fff6f2] border-[#1c0205] shadow-[inset_0_1px_0_rgba(255,190,190,0.22),0_0_12px_rgba(143,16,24,0.42)]"
                        : "bg-[#4a0a16] hover:bg-[#5f0d1c] text-[#cbb6ba] hover:text-[#f3e6e8] border-[#1c0408] shadow-[inset_0_2px_6px_rgba(0,0,0,0.55)]"
                    }`}
                  >
                    {isActive ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  },
);

export default SheetMasksSection;
