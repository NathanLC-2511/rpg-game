import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  MAX_DICE_COUNT,
  MAX_DICE_MODIFIER,
  MAX_QUICK_DICE_HISTORY,
  MIN_DICE_COUNT,
  MIN_DICE_MODIFIER,
  QUICK_DICE_OPTIONS,
  appendRollHistory,
  createQuickDiceRoll,
  resolveDiceRollAction,
  type MasterRollVisibility,
  type QuickDiceOption,
  type QuickDiceRoleMode,
  type QuickDiceRoll,
  type QuickDiceType,
  type QuickDiceVisibility
} from '../utils/quickDice';
import { DiceIcon } from './DiceIcon';

type DicePanelTab = 'table' | 'history';

export interface PublicMasterRollRequest {
  dice: QuickDiceType;
  count: number;
  modifier: number;
}

export interface QuickDiceRollerProps {
  mode?: QuickDiceRoleMode;
  maxHistory?: number;
  className?: string;
  externalRolls?: readonly QuickDiceRoll[];
  onClearExternalRolls?: () => void;
  onPublicRoll?: (request: PublicMasterRollRequest) => Promise<QuickDiceRoll | null>;
  requestedDice?: QuickDiceType | null;
  canRollOfficial?: boolean;
  onOfficialRoll?: (dice: QuickDiceType) => Promise<QuickDiceRoll | null>;
}

const VISIBILITY_BADGE: Record<QuickDiceVisibility, { label: string; cls: string }> = {
  secret: { label: 'Secreta', cls: 'bg-stone-800 text-stone-300 border-stone-700' },
  public: { label: 'Pública', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  official: { label: 'Oficial', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  local: { label: 'Local', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40' }
};

export function QuickDiceRoller({
  mode = 'master',
  maxHistory = MAX_QUICK_DICE_HISTORY,
  className = '',
  externalRolls = [],
  onClearExternalRolls,
  onPublicRoll,
  requestedDice = null,
  canRollOfficial = false,
  onOfficialRoll
}: QuickDiceRollerProps) {
  const [activeTab, setActiveTab] = useState<DicePanelTab>('table');
  const [masterVisibility, setMasterVisibility] = useState<MasterRollVisibility>('secret');
  const [count, setCount] = useState(1);
  const [modifier, setModifier] = useState(0);
  const [localHistory, setLocalHistory] = useState<QuickDiceRoll[]>([]);
  const [activeResult, setActiveResult] = useState<QuickDiceRoll | null>(null);
  const [rolling, setRolling] = useState(false);
  const [rollError, setRollError] = useState<string | null>(null);

  const unifiedHistory = useMemo(() => {
    const merged: QuickDiceRoll[] = [];
    const seen = new Set<string>();
    const combined = [...localHistory, ...externalRolls];
    for (const item of combined) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
      if (merged.length >= maxHistory) break;
    }
    return merged;
  }, [localHistory, externalRolls, maxHistory]);

  useEffect(() => {
    if (!activeResult) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActiveResult(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeResult]);

  async function handleRoll(option: QuickDiceOption) {
    if (rolling) return;
    setRollError(null);

    const resolution = resolveDiceRollAction({
      mode,
      dice: option.type,
      masterVisibility,
      requestedDice,
      canRollOfficial
    });

    if (resolution === 'master-public' && onPublicRoll) {
      setRolling(true);
      try {
        const result = await onPublicRoll({ dice: option.type, count, modifier });
        if (result) {
          setLocalHistory((prev) => appendRollHistory(prev, result, maxHistory));
          setActiveResult(result);
        }
      } catch (err) {
        setRollError(err instanceof Error ? err.message : 'Não foi possível enviar a rolagem pública.');
      } finally {
        setRolling(false);
      }
      return;
    }

    if (resolution === 'player-official' && onOfficialRoll) {
      setRolling(true);
      try {
        const result = await onOfficialRoll(option.type);
        if (result) {
          setLocalHistory((prev) => appendRollHistory(prev, result, maxHistory));
          setActiveResult(result);
        }
      } catch (err) {
        setRollError(err instanceof Error ? err.message : 'Não foi possível executar a rolagem oficial.');
      } finally {
        setRolling(false);
      }
      return;
    }

    const visibility: QuickDiceVisibility = mode === 'player' ? 'local' : 'secret';
    const authorLabel = mode === 'player' ? 'Você' : 'Mestre';
    const nextRoll = createQuickDiceRoll(option, { count, modifier, authorLabel, visibility });
    setLocalHistory((prev) => appendRollHistory(prev, nextRoll, maxHistory));
    setActiveResult(nextRoll);
  }

  function handleSwitchTab(tab: DicePanelTab) {
    setActiveTab(tab);
    if (tab === 'history') {
      setActiveResult(null);
    }
  }

  function handleClearHistory() {
    setLocalHistory([]);
    onClearExternalRolls?.();
  }

  const formattedModifier = modifier >= 0 ? `+${modifier}` : `${modifier}`;

  return (
    <section
      aria-label="Campo de Dados"
      className={`flex min-h-[470px] flex-col overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/95 shadow-lg shadow-black/30 ${className}`}
    >
      {/* Cabeçalho do campo de dados */}
      <div className="bg-stone-950/80 px-4 pt-3.5 pb-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-stone-100">Rolador de Dados</h2>
            <p className="mt-0.5 text-xs text-stone-400">Toque no dado e boa sorte!</p>
          </div>

          {mode === 'master' && (
            <div
              role="group"
              aria-label="Visibilidade da rolagem do Mestre"
              className="inline-flex rounded-lg border border-stone-800 bg-stone-900 p-0.5"
            >
              <button
                type="button"
                aria-pressed={masterVisibility === 'secret'}
                onClick={() => setMasterVisibility('secret')}
                title="Rolagem secreta (visível apenas para o Mestre)"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  masterVisibility === 'secret'
                    ? 'bg-stone-700 text-stone-100'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <EyeOff className="h-3 w-3" />
                Secreta
              </button>
              <button
                type="button"
                aria-pressed={masterVisibility === 'public'}
                onClick={() => setMasterVisibility('public')}
                title="Rolagem pública (compartilhada com a mesa e jogadores)"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  masterVisibility === 'public'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Eye className="h-3 w-3" />
                Pública
              </button>
            </div>
          )}
        </div>

        {mode === 'player' && canRollOfficial && requestedDice && (
          <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
            Pedido oficial do Mestre: toque em <span className="font-mono uppercase">{requestedDice}</span>
          </div>
        )}

        {rollError && (
          <p role="alert" className="mt-2 rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1 text-[11px] text-red-200">
            {rollError}
          </p>
        )}
      </div>

      {/* Abas MESA / HISTÓRICO */}
      <div role="tablist" aria-label="Seções do rolador de dados" className="grid grid-cols-2 border-b border-stone-800 bg-stone-950/60">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'table'}
          onClick={() => handleSwitchTab('table')}
          className={`relative py-2.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            activeTab === 'table' ? 'text-stone-100' : 'text-stone-500 hover:text-stone-300'
          }`}
        >
          Mesa
          {activeTab === 'table' && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400" />}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => handleSwitchTab('history')}
          className={`relative flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            activeTab === 'history' ? 'text-stone-100' : 'text-stone-500 hover:text-stone-300'
          }`}
        >
          Histórico
          {unifiedHistory.length > 0 && (
            <span className="rounded-full bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-300">
              {unifiedHistory.length}
            </span>
          )}
          {activeTab === 'history' && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400" />}
        </button>
      </div>

      {/* Conteúdo principal */}
      {activeTab === 'table' ? (
        <div className="relative flex flex-1 flex-col justify-between bg-stone-900">
          {/* Grade 4 + 3 de dados */}
          <div className="p-3.5">
            <div className="grid grid-cols-4 gap-x-2 gap-y-4" role="group" aria-label="Dados disponíveis">
              {QUICK_DICE_OPTIONS.map((option) => {
                const isOfficialRequest =
                  mode === 'player' && canRollOfficial && requestedDice === option.type;
                return (
                  <button
                    key={option.type}
                    type="button"
                    disabled={rolling}
                    onClick={() => void handleRoll(option)}
                    title={
                      isOfficialRequest
                        ? `Rolar pedido oficial ${option.type}`
                        : `Rolar ${count}${option.type}${modifier !== 0 ? formattedModifier : ''}`
                    }
                    className={`group relative flex flex-col items-center justify-center gap-1 rounded-xl p-1.5 transition-colors active:scale-95 disabled:opacity-60 cursor-pointer ${
                      isOfficialRequest
                        ? 'bg-amber-500/15 ring-2 ring-amber-400 hover:bg-amber-500/25'
                        : 'hover:bg-stone-800/80'
                    }`}
                  >
                    {isOfficialRequest && (
                      <span className="absolute -top-1.5 right-0.5 rounded bg-amber-400 px-1 text-[9px] font-extrabold uppercase text-stone-950">
                        Pedido
                      </span>
                    )}
                    <DiceIcon
                      type={option.type}
                      className={`h-11 w-11 sm:h-12 sm:w-12 transition-colors ${
                        isOfficialRequest
                          ? 'text-amber-200'
                          : 'text-stone-100 group-hover:text-amber-200'
                      }`}
                    />
                    <span
                      className={`text-xs font-semibold ${
                        isOfficialRequest
                          ? 'text-amber-300'
                          : 'text-stone-200 group-hover:text-amber-300'
                      }`}
                    >
                      {option.type}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rodapé de quantidade (1d) e modificador (+0) */}
          <div className="border-t border-stone-800 bg-stone-950/90 px-3 py-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              {/* Quantidade de dados */}
              <div className="flex items-center justify-between gap-1 rounded-lg bg-stone-900/90 p-1">
                <button
                  type="button"
                  aria-label="Diminuir quantidade de dados"
                  disabled={count <= MIN_DICE_COUNT}
                  onClick={() => setCount((prev) => Math.max(MIN_DICE_COUNT, prev - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-stone-100 text-stone-950 transition hover:bg-amber-300 disabled:opacity-35 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5 stroke-[2.75]" />
                </button>
                <span className="font-mono text-xs font-bold text-stone-100" aria-label="Quantidade de dados">
                  {count}d
                </span>
                <button
                  type="button"
                  aria-label="Aumentar quantidade de dados"
                  disabled={count >= MAX_DICE_COUNT}
                  onClick={() => setCount((prev) => Math.min(MAX_DICE_COUNT, prev + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-stone-100 text-stone-950 transition hover:bg-amber-300 disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                </button>
              </div>

              {/* Modificador */}
              <div className="flex items-center justify-between gap-1 rounded-lg bg-stone-900/90 p-1">
                <button
                  type="button"
                  aria-label="Diminuir modificador"
                  disabled={modifier <= MIN_DICE_MODIFIER}
                  onClick={() => setModifier((prev) => Math.max(MIN_DICE_MODIFIER, prev - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-stone-100 text-stone-950 transition hover:bg-amber-300 disabled:opacity-35 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5 stroke-[2.75]" />
                </button>
                <span className="font-mono text-xs font-bold text-stone-100" aria-label="Modificador da rolagem">
                  {formattedModifier}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar modificador"
                  disabled={modifier >= MAX_DICE_MODIFIER}
                  onClick={() => setModifier((prev) => Math.min(MAX_DICE_MODIFIER, prev + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-stone-100 text-stone-950 transition hover:bg-amber-300 disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                </button>
              </div>
            </div>
          </div>

          {/* Overlay de resultado (referência: Resultado do Dado.jpeg) */}
          {activeResult && (
            <div
              role="dialog"
              aria-modal="false"
              aria-label={`Resultado de ${activeResult.formula}: ${activeResult.total}`}
              onClick={() => setActiveResult(null)}
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px] cursor-pointer"
            >
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveResult(null);
                }}
                aria-live="polite"
                aria-atomic="true"
                className="relative flex w-full max-w-[216px] flex-col items-center justify-center rounded-xl border border-stone-700/80 bg-stone-800 px-5 py-6 text-center shadow-2xl"
              >
                <button
                  type="button"
                  aria-label="Fechar resultado"
                  onClick={() => setActiveResult(null)}
                  className="absolute top-2 right-2 rounded-md p-1 text-stone-400 hover:bg-stone-700 hover:text-stone-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>

                <span className="font-mono text-sm font-semibold tracking-wide text-stone-200">
                  {activeResult.formula}
                </span>

                <span className="my-4 font-mono text-6xl font-bold leading-none text-white">
                  {activeResult.total}
                </span>

                <span className="max-w-full break-words font-mono text-xs text-stone-300">
                  {activeResult.breakdown}
                </span>

                <span
                  className={`mt-3 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    VISIBILITY_BADGE[activeResult.visibility].cls
                  }`}
                >
                  {activeResult.authorLabel} · {VISIBILITY_BADGE[activeResult.visibility].label}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Aba HISTÓRICO unificada (separada da tela principal de dados) */
        <div className="flex flex-1 flex-col bg-stone-900">
          <div className="flex items-center justify-between border-b border-stone-800/80 px-4 py-2.5">
            <span className="text-[11px] font-semibold text-stone-400">
              {unifiedHistory.length === 0
                ? 'Sem rolagens nesta sessão'
                : `${unifiedHistory.length} ${unifiedHistory.length === 1 ? 'rolagem' : 'rolagens'} na sessão`}
            </span>
            {unifiedHistory.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-stone-400 hover:bg-stone-800 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Limpar
              </button>
            )}
          </div>

          {unifiedHistory.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center text-xs text-stone-500">
              Nenhuma rolagem registrada ainda. Role um dado na aba <strong className="mt-1 text-stone-300">Mesa</strong>.
            </div>
          ) : (
            <ul className="max-h-[380px] divide-y divide-stone-800/70 overflow-y-auto px-3 py-1">
              {unifiedHistory.map((item) => {
                const badge = VISIBILITY_BADGE[item.visibility];
                return (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-amber-300">{item.formula}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                          {item.authorLabel} · {badge.label}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-stone-500">
                        <span>{item.rolledAt}</span>
                        {(item.count > 1 || item.modifier !== 0) && (
                          <span className="truncate font-mono text-stone-400">{item.breakdown}</span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-1 font-mono text-sm font-extrabold text-stone-100">
                      {item.total}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
