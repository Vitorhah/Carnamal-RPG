import React, { memo, useMemo } from "react";
import { DEMOLOGIA_LOGO_URL } from "../constants/branding";
import { normalizeEpValue } from "../utils/epLogic";
import { CharacterProfileId } from "../utils/profiles";
import {
  areStatusEffectsEqual,
  EMPTY_STATUS_EFFECTS,
  splitStatusEffectsForHud,
  StatusEffect,
} from "../utils/statusEffects";
import {
  canTriggerSurvivalTest,
  UltimoSuspiroState,
} from "../utils/ultimoSuspiro";
import { MasterUltimoSuspiroControls } from "./MasterUltimoSuspiroControls";
import { SheetLevelControl } from "./SheetLevelControl";
import { StatMathInput } from "./StatMathInput";
import { StatusPostIt } from "./StatusPostIts";
import { UltimoSuspiroBadge } from "./UltimoSuspiroBadge";

export interface SheetHudProps {
  name: string;
  hpCurrent: number;
  hpMax: number;
  peCurrent: number;
  peMax: number;
  smCurrent: number;
  smMax: number;
  ep: number;
  lv: number;
  profile: CharacterProfileId;
  variables: Record<string, unknown>;
  statusEffects: StatusEffect[];
  ultimoSuspiro: UltimoSuspiroState;
  isSheetRlMode: boolean;
  /** Quando true, exibe SM (Sanidade Mental) no lugar de PE no HUD sem ativar o modo Real L. */
  useSmResource?: boolean;
  isMaster: boolean;
  canInteractUltimoSuspiro: boolean;
  brandingHeaderTitle: string;
  brandingSecondaryLogo: string;
  brandingCampaignIcon?: string;
  brandingSeasonSubtitle?: string;
  activeMaskName?: string | null;
  activeMaskIntent?: string | null;
  onNameChange: (nextName: string) => void;
  onChangeLv?: (nextLv: number) => void;
  onUpdateHpCurrent: (val: number) => void;
  onUpdateHpMax: (val: number) => void;
  onUpdatePeCurrent: (val: number) => void;
  onUpdatePeMax: (val: number) => void;
  onUpdateSmCurrent: (val: number) => void;
  onUpdateSmMax: (val: number) => void;
  onTriggerUltimoSuspiroTest: () => void;
  onAdvanceUltimoSuspiroTurn: () => void;
  onFinalizeUltimoSuspiroDeath: () => void;
  onReviveUltimoSuspiro: (targetHp: number) => void;
}

interface HudStatusSideProps {
  effects: StatusEffect[];
  side: "left" | "right";
}

const HudStatusSide = memo<HudStatusSideProps>(
  ({ effects, side }) => {
    const isLeft = side === "left";
    return (
      <div
        className={`flex flex-col ${
          isLeft ? "items-end" : "items-start"
        } justify-center gap-3 min-w-0`}
      >
        {effects.map((eff, idx) => (
          <StatusPostIt
            key={eff.id}
            effect={eff}
            index={isLeft ? idx * 2 : idx * 2 + 1}
            compact
          />
        ))}
      </div>
    );
  },
  (prev, next) =>
    prev.side === next.side && areStatusEffectsEqual(prev.effects, next.effects),
);

interface HudBrandingHeaderProps {
  headerTitle: string;
  secondaryLogo: string;
  campaignIcon?: string;
  seasonSubtitle?: string;
}

const HudBrandingHeader = memo<HudBrandingHeaderProps>(
  ({ headerTitle, secondaryLogo, campaignIcon, seasonSubtitle }) => (
    <div className="shrink-0 flex flex-col items-center justify-center gap-1">
      {(campaignIcon || seasonSubtitle) && (
        <div
          data-testid="hud-campaign-banner"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#0e0e13]/85 border border-[#2a2a36] text-[9px] font-mono uppercase tracking-[0.18em] text-[#c7c8d6] max-w-[220px]"
        >
          {campaignIcon && (
            <img
              src={campaignIcon}
              alt="Ícone da campanha"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="w-3.5 h-3.5 object-cover shrink-0"
            />
          )}
          <span className="truncate">{seasonSubtitle || headerTitle}</span>
        </div>
      )}
      <img
        className="eye-logo"
        src={secondaryLogo}
        alt={
          headerTitle !== "Carnamal"
            ? `Símbolo ${headerTitle}`
            : "Símbolo Carnamal"
        }
        onError={(e) => {
          if (e.currentTarget.src !== DEMOLOGIA_LOGO_URL) {
            e.currentTarget.src = DEMOLOGIA_LOGO_URL;
          }
        }}
        decoding="async"
      />
    </div>
  ),
);

interface HudCharacterIdentityProps {
  name: string;
  ep: number;
  lv: number;
  variables: Record<string, unknown>;
  profile: CharacterProfileId;
  isMaster: boolean;
  isRlMode: boolean;
  activeMaskName?: string | null;
  activeMaskIntent?: string | null;
  onNameChange: (nextName: string) => void;
  onChangeLv?: (nextLv: number) => void;
}

const HudCharacterIdentity = memo<HudCharacterIdentityProps>(
  ({
    name,
    ep,
    lv,
    variables,
    profile,
    isMaster,
    isRlMode,
    activeMaskName,
    activeMaskIntent,
    onNameChange,
    onChangeLv,
  }) => {
    const isMasked = Boolean(activeMaskName && activeMaskName.trim().length > 0);
    const displayedName = isMasked ? activeMaskName!.trim() : name;

    return (
      <>
        <input
          data-testid="sheet-character-name-input"
          data-masked={isMasked ? "true" : "false"}
          className={`character-name-input bg-transparent font-bold text-center text-[29px] sm:text-[35px] md:text-[41px] uppercase outline-none w-full px-2 ${
            isMasked ? "character-name-masked" : "text-white"
          }`}
          style={{ zIndex: 10 }}
          value={displayedName}
          readOnly={isMasked}
          onChange={(e) => {
            if (!isMasked) onNameChange(e.target.value);
          }}
          title={
            isMasked
              ? `Máscara ativa: ${displayedName} (Identidade original: ${name || "Sem Nome"})`
              : "Nome do Personagem"
          }
          placeholder="NOME"
        />
        {isMasked && activeMaskIntent && activeMaskIntent.trim() !== "" && (
          <div
            data-testid="hud-mask-intent"
            className="pointer-events-none select-none -mt-0.5 mb-1.5 px-3 text-center font-serif italic text-[11px] sm:text-[12px] text-[#e09a9e] tracking-[0.04em] max-w-[360px] leading-snug"
            style={{ textShadow: "0 1px 6px rgba(0,0,0,0.95)" }}
          >
            “{activeMaskIntent.trim()}”
          </div>
        )}
      <div
        data-testid="sheet-ep-lv-row"
        className="-mt-1 mb-1.5 inline-flex items-center justify-center gap-3 leading-none"
      >
        <div
          data-testid="sheet-ep-indicator"
          className="sheet-meta-text-outline pointer-events-none select-none cursor-default inline-flex items-baseline justify-center gap-1.5 font-mono text-[12px] sm:text-[13px] font-bold uppercase tracking-[0.2em] leading-none"
        >
          <span className="text-[#ef4444]">EP</span>
          <span className="text-[#ffffff] tabular-nums">
            {normalizeEpValue(ep, 0)}%
          </span>
        </div>
        <span
          aria-hidden="true"
          className="sheet-meta-text-outline pointer-events-none select-none font-mono text-[11px] font-bold text-[#c4c5d2] leading-none"
        >
          |
        </span>
        <SheetLevelControl
          lv={lv}
          variables={variables}
          profile={profile}
          isMaster={isMaster}
          onChangeLv={isMaster ? onChangeLv : undefined}
          isRlMode={isRlMode}
        />
      </div>
      </>
    );
  },
);

interface HudHpReadoutProps {
  hpCurrent: number;
  hpMax: number;
  isDead: boolean;
}

const HudHpReadout = memo<HudHpReadoutProps>(
  ({ hpCurrent, hpMax, isDead }) => (
    <div className={`hp-text z-0 ${isDead ? "hp-text-dead" : ""}`}>
      <span>
        {hpCurrent}/{hpMax}
      </span>
      HP
    </div>
  ),
);

interface HudResourceReadoutProps {
  isRlMode: boolean;
  peCurrent: number;
  peMax: number;
  smCurrent: number;
  smMax: number;
}

const HudResourceReadout = memo<HudResourceReadoutProps>(
  ({ isRlMode, peCurrent, peMax, smCurrent, smMax }) => {
    if (!isRlMode) {
      return (
        <div className="pe-text z-0">
          <span>
            {peCurrent}/{peMax}
          </span>
          PE
        </div>
      );
    }
    return (
      <div className="sm-text sn-text z-0" title="Sanidade Mental (SM)">
        <span>
          {smCurrent}/{smMax}
        </span>
        SM
      </div>
    );
  },
);

interface HudHpBarSectionProps {
  hpCurrent: number;
  hpMax: number;
  ultimoSuspiro: UltimoSuspiroState;
  canInteractUltimoSuspiro: boolean;
  isMaster: boolean;
  characterName: string;
  onUpdateHpCurrent: (val: number) => void;
  onUpdateHpMax: (val: number) => void;
  onTriggerUltimoSuspiroTest: () => void;
  onAdvanceUltimoSuspiroTurn: () => void;
  onFinalizeUltimoSuspiroDeath: () => void;
  onReviveUltimoSuspiro: (targetHp: number) => void;
}

const HudHpBarSection = memo<HudHpBarSectionProps>(
  ({
    hpCurrent,
    hpMax,
    ultimoSuspiro,
    canInteractUltimoSuspiro,
    isMaster,
    characterName,
    onUpdateHpCurrent,
    onUpdateHpMax,
    onTriggerUltimoSuspiroTest,
    onAdvanceUltimoSuspiroTurn,
    onFinalizeUltimoSuspiroDeath,
    onReviveUltimoSuspiro,
  }) => {
    const isDead = ultimoSuspiro.status === "dead";
    const hpPercent =
      hpMax > 0
        ? Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) || 0
        : 0;
    const hpScale = isDead ? 1 : Math.max(0, Math.min(1, hpPercent / 100));

    return (
      <>
        {/* Barra de HP (sempre visível; fica totalmente cinza em MORTE DEFINITIVA 3/3) */}
        <div
          data-testid="sheet-hp-bar-wrapper"
          data-ultimo-suspiro={ultimoSuspiro.status}
          className={`bar-wrapper ${isDead ? "hp-bar-dead" : ""}`}
        >
          <div
            className={`bar-fill hp-fill ${isDead ? "hp-fill-dead" : ""}`}
            style={{
              transform: `scaleX(${hpScale}) translateZ(0)`,
            }}
          />
        </div>
        <div className="status-inputs gap-2 flex-wrap">
          <span className={isDead ? "text-[#71717a]" : undefined}>
            HP:{" "}
            <StatMathInput
              value={hpCurrent}
              disabled={isDead}
              className={`w-12 bg-transparent border-none text-center font-bold font-mono outline-none ${
                isDead ? "text-[#71717a] cursor-not-allowed" : "text-white"
              }`}
              onSave={onUpdateHpCurrent}
              ariaLabel="Editar Vida Atual"
              title={
                isDead
                  ? "Morte Definitiva (3/3) — apenas o Mestre pode reviver"
                  : "Editar Vida Atual (digite um número ou use +, -, * como: +20, -15, *2)"
              }
            />{" "}
            /{" "}
            <StatMathInput
              value={hpMax}
              className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
              onSave={onUpdateHpMax}
              placeholder="Max HP"
              ariaLabel="Editar Vida Máxima"
              title="Editar Vida Máxima"
            />
          </span>

          <UltimoSuspiroBadge
            ultimoSuspiro={ultimoSuspiro}
            canInteract={canTriggerSurvivalTest(
              ultimoSuspiro,
              canInteractUltimoSuspiro,
            )}
            onTriggerTest={onTriggerUltimoSuspiroTest}
          />
        </div>

        {isMaster && ultimoSuspiro.status !== "alive" && (
          <MasterUltimoSuspiroControls
            ultimoSuspiro={ultimoSuspiro}
            maxHp={hpMax}
            characterName={characterName || "Personagem"}
            isMaster={isMaster}
            compact
            onAdvanceTurn={onAdvanceUltimoSuspiroTurn}
            onFinalizeDeath={onFinalizeUltimoSuspiroDeath}
            onRevive={onReviveUltimoSuspiro}
          />
        )}
      </>
    );
  },
  (prev, next) =>
    prev.hpCurrent === next.hpCurrent &&
    prev.hpMax === next.hpMax &&
    prev.canInteractUltimoSuspiro === next.canInteractUltimoSuspiro &&
    prev.isMaster === next.isMaster &&
    prev.characterName === next.characterName &&
    prev.onUpdateHpCurrent === next.onUpdateHpCurrent &&
    prev.onUpdateHpMax === next.onUpdateHpMax &&
    prev.onTriggerUltimoSuspiroTest === next.onTriggerUltimoSuspiroTest &&
    prev.onAdvanceUltimoSuspiroTurn === next.onAdvanceUltimoSuspiroTurn &&
    prev.onFinalizeUltimoSuspiroDeath === next.onFinalizeUltimoSuspiroDeath &&
    prev.onReviveUltimoSuspiro === next.onReviveUltimoSuspiro &&
    prev.ultimoSuspiro.status === next.ultimoSuspiro.status &&
    prev.ultimoSuspiro.failures === next.ultimoSuspiro.failures &&
    prev.ultimoSuspiro.maxFailures === next.ultimoSuspiro.maxFailures &&
    Boolean(prev.ultimoSuspiro.coinFlipPending) ===
      Boolean(next.ultimoSuspiro.coinFlipPending) &&
    Boolean(prev.ultimoSuspiro.coinFlipUsed) ===
      Boolean(next.ultimoSuspiro.coinFlipUsed),
);

interface HudSecondaryResourceBarProps {
  isRlMode: boolean;
  peCurrent: number;
  peMax: number;
  smCurrent: number;
  smMax: number;
  onUpdatePeCurrent: (val: number) => void;
  onUpdatePeMax: (val: number) => void;
  onUpdateSmCurrent: (val: number) => void;
  onUpdateSmMax: (val: number) => void;
}

const HudSecondaryResourceBar = memo<HudSecondaryResourceBarProps>(
  ({
    isRlMode,
    peCurrent,
    peMax,
    smCurrent,
    smMax,
    onUpdatePeCurrent,
    onUpdatePeMax,
    onUpdateSmCurrent,
    onUpdateSmMax,
  }) => {
    if (!isRlMode) {
      const pePercent =
        peMax > 0
          ? Math.max(0, Math.min(100, (peCurrent / peMax) * 100)) || 0
          : 0;
      const peScale = Math.max(0, Math.min(1, pePercent / 100));

      return (
        <>
          <div className="bar-wrapper mt-2 sm:mt-2.5">
            <div
              className="bar-fill pe-fill"
              style={{
                transform: `scaleX(${peScale}) translateZ(0)`,
              }}
            />
          </div>
          <div className="status-inputs">
            <span>
              PE:{" "}
              <StatMathInput
                value={peCurrent}
                className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                onSave={onUpdatePeCurrent}
                ariaLabel="Editar Energia Atual"
                title="Editar Energia Atual (digite um número ou use +, -, * como: +20, -15, *2)"
              />{" "}
              /{" "}
              <StatMathInput
                value={peMax}
                className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                onSave={onUpdatePeMax}
                placeholder="Max PE"
                ariaLabel="Editar Energia Máxima"
                title="Editar Energia Máxima"
              />
            </span>
          </div>
        </>
      );
    }

    const smPercent =
      smMax > 0
        ? Math.max(0, Math.min(100, (smCurrent / smMax) * 100)) || 0
        : 0;
    const smScale = Math.max(0, Math.min(1, smPercent / 100));

    return (
      <>
        <div className="bar-wrapper mt-2 sm:mt-2.5">
          <div
            className="bar-fill sm-fill"
            style={{
              transform: `scaleX(${smScale}) translateZ(0)`,
            }}
            title={`Sanidade Mental: ${smCurrent}/${smMax}`}
          />
        </div>
        <div className="status-inputs">
          <span title="Sanidade Mental">
            SM:{" "}
            <StatMathInput
              value={smCurrent}
              className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
              onSave={onUpdateSmCurrent}
              ariaLabel="Editar Sanidade Atual"
              title="Editar Sanidade Atual (digite um número ou use +, -, * como: +20, -15, *2)"
            />{" "}
            /{" "}
            <StatMathInput
              value={smMax}
              className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
              onSave={onUpdateSmMax}
              placeholder="Max SM"
              ariaLabel="Editar Sanidade Máxima"
              title="Editar Sanidade Máxima"
            />
          </span>
        </div>
      </>
    );
  },
);

const SheetHudBase: React.FC<SheetHudProps> = ({
  name,
  hpCurrent,
  hpMax,
  peCurrent,
  peMax,
  smCurrent,
  smMax,
  ep,
  lv,
  profile,
  variables,
  statusEffects,
  ultimoSuspiro,
  isSheetRlMode,
  useSmResource = false,
  isMaster,
  canInteractUltimoSuspiro,
  brandingHeaderTitle,
  brandingSecondaryLogo,
  brandingCampaignIcon,
  brandingSeasonSubtitle,
  activeMaskName = null,
  activeMaskIntent = null,
  onNameChange,
  onChangeLv,
  onUpdateHpCurrent,
  onUpdateHpMax,
  onUpdatePeCurrent,
  onUpdatePeMax,
  onUpdateSmCurrent,
  onUpdateSmMax,
  onTriggerUltimoSuspiroTest,
  onAdvanceUltimoSuspiroTurn,
  onFinalizeUltimoSuspiroDeath,
  onReviveUltimoSuspiro,
}) => {
  const { leftEffects, rightEffects } = useMemo(
    () => splitStatusEffectsForHud(statusEffects || EMPTY_STATUS_EFFECTS),
    [statusEffects],
  );
  const isDead = ultimoSuspiro.status === "dead";
  const showSmResource = Boolean(isSheetRlMode || useSmResource);

  return (
    <div className="hud-container relative pointer-events-auto">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-4 w-full px-2 sm:px-4 mb-1">
        <HudStatusSide effects={leftEffects} side="left" />

        <HudBrandingHeader
          headerTitle={brandingHeaderTitle}
          secondaryLogo={brandingSecondaryLogo}
          campaignIcon={brandingCampaignIcon}
          seasonSubtitle={brandingSeasonSubtitle}
        />

        <HudStatusSide effects={rightEffects} side="right" />
      </div>

      <div className="status-numbers relative">
        <HudCharacterIdentity
          name={name}
          ep={ep}
          lv={lv}
          variables={variables}
          profile={profile}
          isMaster={isMaster}
          isRlMode={isSheetRlMode}
          activeMaskName={activeMaskName}
          activeMaskIntent={activeMaskIntent}
          onNameChange={onNameChange}
          onChangeLv={onChangeLv}
        />
        <HudHpReadout hpCurrent={hpCurrent} hpMax={hpMax} isDead={isDead} />
        <HudResourceReadout
          isRlMode={showSmResource}
          peCurrent={peCurrent}
          peMax={peMax}
          smCurrent={smCurrent}
          smMax={smMax}
        />
      </div>

      <div className="status-bars">
        <HudHpBarSection
          hpCurrent={hpCurrent}
          hpMax={hpMax}
          ultimoSuspiro={ultimoSuspiro}
          canInteractUltimoSuspiro={canInteractUltimoSuspiro}
          isMaster={isMaster}
          characterName={name}
          onUpdateHpCurrent={onUpdateHpCurrent}
          onUpdateHpMax={onUpdateHpMax}
          onTriggerUltimoSuspiroTest={onTriggerUltimoSuspiroTest}
          onAdvanceUltimoSuspiroTurn={onAdvanceUltimoSuspiroTurn}
          onFinalizeUltimoSuspiroDeath={onFinalizeUltimoSuspiroDeath}
          onReviveUltimoSuspiro={onReviveUltimoSuspiro}
        />

        <HudSecondaryResourceBar
          isRlMode={showSmResource}
          peCurrent={peCurrent}
          peMax={peMax}
          smCurrent={smCurrent}
          smMax={smMax}
          onUpdatePeCurrent={onUpdatePeCurrent}
          onUpdatePeMax={onUpdatePeMax}
          onUpdateSmCurrent={onUpdateSmCurrent}
          onUpdateSmMax={onUpdateSmMax}
        />
      </div>
    </div>
  );
};

const areSheetHudPropsEqual = (
  prev: SheetHudProps,
  next: SheetHudProps,
): boolean =>
  prev.name === next.name &&
  prev.hpCurrent === next.hpCurrent &&
  prev.hpMax === next.hpMax &&
  prev.peCurrent === next.peCurrent &&
  prev.peMax === next.peMax &&
  prev.smCurrent === next.smCurrent &&
  prev.smMax === next.smMax &&
  prev.ep === next.ep &&
  prev.lv === next.lv &&
  prev.profile === next.profile &&
  prev.variables === next.variables &&
  prev.isSheetRlMode === next.isSheetRlMode &&
  Boolean(prev.useSmResource) === Boolean(next.useSmResource) &&
  prev.isMaster === next.isMaster &&
  prev.canInteractUltimoSuspiro === next.canInteractUltimoSuspiro &&
  prev.brandingHeaderTitle === next.brandingHeaderTitle &&
  prev.brandingSecondaryLogo === next.brandingSecondaryLogo &&
  prev.brandingCampaignIcon === next.brandingCampaignIcon &&
  prev.brandingSeasonSubtitle === next.brandingSeasonSubtitle &&
  (prev.activeMaskName || null) === (next.activeMaskName || null) &&
  (prev.activeMaskIntent || null) === (next.activeMaskIntent || null) &&
  prev.onNameChange === next.onNameChange &&
  prev.onChangeLv === next.onChangeLv &&
  prev.onUpdateHpCurrent === next.onUpdateHpCurrent &&
  prev.onUpdateHpMax === next.onUpdateHpMax &&
  prev.onUpdatePeCurrent === next.onUpdatePeCurrent &&
  prev.onUpdatePeMax === next.onUpdatePeMax &&
  prev.onUpdateSmCurrent === next.onUpdateSmCurrent &&
  prev.onUpdateSmMax === next.onUpdateSmMax &&
  prev.onTriggerUltimoSuspiroTest === next.onTriggerUltimoSuspiroTest &&
  prev.onAdvanceUltimoSuspiroTurn === next.onAdvanceUltimoSuspiroTurn &&
  prev.onFinalizeUltimoSuspiroDeath === next.onFinalizeUltimoSuspiroDeath &&
  prev.onReviveUltimoSuspiro === next.onReviveUltimoSuspiro &&
  prev.ultimoSuspiro.status === next.ultimoSuspiro.status &&
  prev.ultimoSuspiro.failures === next.ultimoSuspiro.failures &&
  prev.ultimoSuspiro.maxFailures === next.ultimoSuspiro.maxFailures &&
  Boolean(prev.ultimoSuspiro.coinFlipPending) ===
    Boolean(next.ultimoSuspiro.coinFlipPending) &&
  Boolean(prev.ultimoSuspiro.coinFlipUsed) ===
    Boolean(next.ultimoSuspiro.coinFlipUsed) &&
  areStatusEffectsEqual(prev.statusEffects, next.statusEffects);

export const SheetHud = memo(SheetHudBase, areSheetHudPropsEqual);
export default SheetHud;
