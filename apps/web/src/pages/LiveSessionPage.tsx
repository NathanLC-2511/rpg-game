import { useEffect, useRef, useState } from 'react';
import {
  type Atmosphere,
  type CampaignDetail,
  type DiceRollEvent,
  type DiceType,
  type MasterSessionState
} from '@rpg-game/shared';
import {
  CheckCircle2,
  Copy,
  Dices,
  Eye,
  EyeOff,
  Lock,
  Power,
  ShieldAlert,
  Sparkles,
  Unlock,
  UserPlus,
  UserX,
  WifiOff,
  Move
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import { masterApi } from '../api/client';
import { createMasterSocket } from '../api/socket';
import { PixelMapCanvas } from '../components/PixelMapCanvas';
import { QuickDiceRoller, type PublicMasterRollRequest } from '../components/QuickDiceRoller';
import {
  appendRollHistory,
  diceRollEventToQuickRoll,
  toServerDiceType,
  type QuickDiceRoll
} from '../utils/quickDice';

interface LiveSessionPageProps {
  sessionId: string;
  campaignId: string;
  onExitSession: () => void;
}

const DICE_OPTIONS: DiceType[] = ['D4', 'D6', 'D8', 'D10', 'D12', 'D20'];

export function LiveSessionPage({ sessionId, campaignId, onExitSession }: LiveSessionPageProps) {
  const [state, setState] = useState<MasterSessionState | null>(null);
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [connected, setConnected] = useState(true);
  const [copied, setCopied] = useState(false);
  const [selectedToken, setSelectedToken] = useState<{ id: string; type: 'character' | 'npc'; name: string } | null>(null);
  const [npcName, setNpcName] = useState('');
  const [closing, setClosing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [sessionRolls, setSessionRolls] = useState<QuickDiceRoll[]>([]);
  const socketRef = useRef<Socket | null>(null);

  function notify(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  }

  useEffect(() => {
    void masterApi.getCampaign(campaignId).then((res) => setCampaign(res.campaign));

    setSessionRolls([]);
    const socket = createMasterSocket(sessionId);
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('session:master_state', (next: MasterSessionState) => setState(next));
    socket.on('session:dice_rolled', (rollEvent: DiceRollEvent) => {
      const converted = diceRollEventToQuickRoll(rollEvent);
      setSessionRolls((prev) => appendRollHistory(prev, converted));
    });
    socket.on('session:closed', () => onExitSession());

    const hb = setInterval(() => {
      if (socket.connected) socket.emit('master:heartbeat');
    }, 3000);

    return () => {
      clearInterval(hb);
      socket.disconnect();
    };
  }, [sessionId, campaignId, onExitSession]);

  function emitCommand(event: string, payload: Record<string, unknown>, successMsg?: string) {
    socketRef.current?.emit(event, payload, (ack: { ok: boolean; error?: { message: string } }) => {
      if (!ack?.ok) {
        notify(ack?.error?.message || 'Não foi possível aplicar o comando.');
      } else if (successMsg) {
        notify(successMsg);
      }
    });
  }

  function handlePublicMasterRoll(request: PublicMasterRollRequest): Promise<QuickDiceRoll | null> {
    const socket = socketRef.current;
    if (!socket || !socket.connected) {
      return Promise.reject(new Error('Sem conexão com o servidor para rolagem pública.'));
    }

    return new Promise<QuickDiceRoll | null>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('Tempo limite excedido ao enviar rolagem pública.'));
      }, 5000);

      socket.emit(
        'master:roll_dice',
        {
          diceType: toServerDiceType(request.dice),
          count: request.count,
          modifier: request.modifier
        },
        (ack: { ok: boolean; roll?: DiceRollEvent; error?: { message: string } }) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!ack?.ok || !ack.roll) {
            reject(new Error(ack?.error?.message || 'Não foi possível publicar a rolagem na mesa.'));
            return;
          }
          const converted = diceRollEventToQuickRoll(ack.roll);
          setSessionRolls((prev) => appendRollHistory(prev, converted));
          resolve(converted);
        }
      );
    });
  }

  async function handleCopyInvite() {
    if (!state) return;
    try {
      await navigator.clipboard.writeText(state.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(`Link: ${state.inviteUrl}`);
    }
  }

  async function handleCloseSession() {
    setClosing(true);
    try {
      await masterApi.closeSession(sessionId);
      onExitSession();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao encerrar sessão.');
      setClosing(false);
    }
  }

  async function handleSimulateJoin(characterId: string, characterName: string) {
    try {
      await masterApi.addTestParticipant(sessionId, { characterId, playerName: `Jogador (${characterName})` });
      notify(`${characterName} conectado à sala.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao conectar participante.');
    }
  }

  function handleAddNpc() {
    if (!state || npcName.trim().length < 2) return;
    const sp = state.activeScenario?.spawnPoints[0] || { x: 2, y: 2 };
    const nextNpcs = [
      ...state.dynamicOverrides.npcs,
      {
        id: `npc-${Date.now()}`,
        name: npcName.trim(),
        spriteId: 'npc-guard',
        x: sp.x,
        y: sp.y,
        visible: true
      }
    ];
    emitCommand('master:update_dynamic_scene', { npcs: nextNpcs }, `NPC "${npcName.trim()}" adicionado à cena.`);
    setNpcName('');
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-stone-400">
        Conectando ao Painel Ao Vivo da Sessão...
      </div>
    );
  }

  const modeBadge =
    state.controlMode === 'LOCKED_NARRATION'
      ? { label: 'Narração Travada (Controles Bloqueados)', cls: 'bg-red-500/20 text-red-300 ring-red-500/50' }
      : state.controlMode === 'FREE_EXPLORATION'
        ? { label: 'Exploração Livre (Todos Liberados)', cls: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/50' }
        : {
            label: `Turno Individual: ${state.participants.find((p) => p.id === state.activePlayerId)?.characterName || 'Jogador'}`,
            cls: 'bg-amber-500/20 text-amber-300 ring-amber-500/50'
          };

  const unlinkedChars = (campaign?.characters || []).filter(
    (c) => !state.participants.some((p) => p.characterId === c.id)
  );

  return (
    <div className="min-h-screen bg-stone-950 pb-12">
      {!connected && (
        <div className="flex items-center justify-center gap-2 bg-red-600 px-4 py-2 text-sm font-semibold text-white">
          <WifiOff className="h-4 w-4" />
          Conexão perdida — reconectando... (a sessão será travada automaticamente após 10 s de queda)
        </div>
      )}

      {/* Barra Superior de Comando */}
      <header className="border-b border-stone-800 bg-stone-900/90 px-6 py-4">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">Sessão Ao Vivo</p>
              <h1 className="text-xl font-bold text-stone-100">{state.campaignTitle}</h1>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2">
              <span className="text-xs text-stone-400">Código da Sala:</span>
              <span className="font-mono text-lg font-extrabold tracking-widest text-amber-300">
                {state.roomCode}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="ml-1 inline-flex items-center gap-1 rounded-lg bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-200 hover:bg-stone-700 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copiado!' : 'Copiar Link'}
              </button>
            </div>

            <span className={`rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 ${modeBadge.cls}`}>
              {modeBadge.label}
            </span>
          </div>

          <button
            type="button"
            disabled={closing}
            onClick={() => void handleCloseSession()}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
          >
            <Power className="h-4 w-4" />
            {closing ? 'Salvando e encerrando...' : 'Salvar e Encerrar Sessão'}
          </button>
        </div>
      </header>

      {feedback && (
        <div className="mx-auto mt-4 max-w-[1600px] px-6">
          <div className="rounded-xl border border-amber-700/50 bg-amber-950/50 px-4 py-2.5 text-sm text-amber-200">
            {feedback}
          </div>
        </div>
      )}

      <main className="mx-auto mt-6 grid max-w-[1600px] gap-6 px-6 lg:grid-cols-12 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)_minmax(290px,330px)]">
        {/* COLUNA ESQUERDA: Preview 2D + Troca Dinâmica de Cenário */}
        <section className="space-y-4 lg:col-span-7 xl:col-span-1">
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-stone-100">
                Cenário Ativo na Mesa: <span className="text-amber-300">{state.activeScenario?.name || 'Nenhum'}</span>
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={state.activeScenario?.id || ''}
                  onChange={(e) => {
                    if (e.target.value) emitCommand('master:change_scenario', { scenarioId: e.target.value }, 'Cenário atualizado na mesa.');
                  }}
                  className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-100"
                >
                  <option value="">Selecionar cenário...</option>
                  {(campaign?.scenarios || []).map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </select>

                <select
                  value={state.dynamicOverrides.atmosphere}
                  onChange={(e) =>
                    emitCommand('master:update_dynamic_scene', { atmosphere: e.target.value as Atmosphere })
                  }
                  className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-100"
                >
                  <option value="default">Clima: Padrão</option>
                  <option value="night">Clima: Noite</option>
                  <option value="fog">Clima: Névoa</option>
                  <option value="tension">Clima: Tensão</option>
                </select>
              </div>
            </div>

            {state.activeScenario ? (
              <>
                <PixelMapCanvas
                  scenario={state.activeScenario}
                  tokens={state.tokens}
                  elementVisibility={state.dynamicOverrides.elementVisibility}
                  atmosphere={state.dynamicOverrides.atmosphere}
                  showHiddenForMaster
                  selectedTokenId={selectedToken?.id || null}
                  onCellClick={(x, y) => {
                    if (selectedToken) {
                      emitCommand(
                        'master:move_token',
                        { tokenId: selectedToken.id, tokenType: selectedToken.type, x, y },
                        `${selectedToken.name} movido para (${x}, ${y}).`
                      );
                      setSelectedToken(null);
                      return;
                    }
                    const clicked = state.tokens.find((t) => t.x === x && t.y === y);
                    if (clicked) {
                      setSelectedToken({ id: clicked.id, type: clicked.type, name: clicked.name });
                    }
                  }}
                />
                <p className="mt-2 flex items-center gap-1.5 text-xs text-stone-400">
                  <Move className="h-3.5 w-3.5 text-amber-400" />
                  {selectedToken
                    ? `Movendo "${selectedToken.name}" — clique em qualquer célula do mapa para reposicionar.`
                    : 'Clique em um personagem ou NPC no mapa para movê-lo manualmente.'}
                </p>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-stone-700 p-10 text-center text-sm text-stone-400">
                Nenhum cenário 2D criado nesta campanha. Volte à preparação para criar ou enviar um mapa.
              </div>
            )}

            {/* Elementos reveláveis + NPCs rápidos */}
            <div className="mt-4 grid gap-4 border-t border-stone-800 pt-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold text-stone-300">Elementos Reveláveis da Cena</p>
                {!state.activeScenario?.layers.dynamicElements.length ? (
                  <p className="text-xs text-stone-500">Nenhum elemento secreto neste cenário.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {state.activeScenario.layers.dynamicElements.map((el) => {
                      const visible = state.dynamicOverrides.elementVisibility[el.id] ?? el.visible;
                      return (
                        <button
                          key={el.id}
                          type="button"
                          onClick={() =>
                            emitCommand('master:update_dynamic_scene', {
                              elementVisibility: { [el.id]: !visible }
                            })
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            visible ? 'bg-purple-500 text-white' : 'bg-stone-800 text-stone-300'
                          }`}
                        >
                          {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {el.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-stone-300">Adicionar NPC na Cena</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={npcName}
                    onChange={(e) => setNpcName(e.target.value)}
                    placeholder="Nome do NPC (ex.: Guarda)"
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddNpc}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400 cursor-pointer"
                  >
                    Colocar
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Área estritamente privada do Mestre (RN-06) */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-amber-900/40 bg-stone-900/70 p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Lock className="h-3.5 w-3.5" />
                Notas Secretas (Apenas Mestre)
              </h3>
              <p className="whitespace-pre-wrap text-xs text-stone-300">
                {state.privateNotes || 'Nenhuma nota secreta cadastrada na Bíblia da Campanha.'}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Marcos Obrigatórios
              </h3>
              {state.milestones.length === 0 ? (
                <p className="text-xs text-stone-500">Sem marcos cadastrados.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {state.milestones.map((m) => (
                    <li key={m.id} className={m.isCompleted ? 'text-stone-500 line-through' : 'text-stone-200'}>
                      • {m.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* COLUNA CENTRAL: Controles de 1 Clique de Turno & Participantes */}
        <section className="space-y-4 lg:col-span-5 xl:col-span-1">
          <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-5">
            <h2 className="mb-3 text-sm font-bold text-stone-100">Controle de Narração e Turnos</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  emitCommand(
                    'master:set_control_mode',
                    { mode: 'LOCKED_NARRATION', activePlayerId: null },
                    'Todos os controles travados para narração.'
                  )
                }
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-sm font-bold transition cursor-pointer ${
                  state.controlMode === 'LOCKED_NARRATION'
                    ? 'border-red-500 bg-red-600 text-white shadow-lg shadow-red-950/50'
                    : 'border-stone-700 bg-stone-950 text-stone-200 hover:border-red-500/60'
                }`}
              >
                <Lock className="h-6 w-6" />
                Travar Tudo (Narração)
              </button>

              <button
                type="button"
                onClick={() =>
                  emitCommand(
                    'master:set_control_mode',
                    { mode: 'FREE_EXPLORATION', activePlayerId: null },
                    'Exploração livre ativada para todos os jogadores.'
                  )
                }
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-sm font-bold transition cursor-pointer ${
                  state.controlMode === 'FREE_EXPLORATION'
                    ? 'border-emerald-400 bg-emerald-500 text-stone-950 shadow-lg shadow-emerald-950/50'
                    : 'border-stone-700 bg-stone-950 text-stone-200 hover:border-emerald-500/60'
                }`}
              >
                <Unlock className="h-6 w-6" />
                Exploração Livre
              </button>
            </div>
          </div>

          {/* Lista de Jogadores Conectados */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-100">
                Jogadores na Mesa ({state.participants.length}/8)
              </h2>
              {state.lastDiceRoll && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                  <Dices className="h-3.5 w-3.5" />
                  {state.lastDiceRoll.characterName}: {state.lastDiceRoll.formula || state.lastDiceRoll.diceType} →{' '}
                  {state.lastDiceRoll.result}
                </span>
              )}
            </div>

            {state.participants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-700 p-5 text-center text-xs text-stone-400">
                0 jogadores conectados — compartilhe o código <strong className="text-amber-300">{state.roomCode}</strong> ou conecte um personagem de teste abaixo.
              </div>
            ) : (
              <div className="space-y-3">
                {state.participants.map((p) => {
                  const isTurn = state.controlMode === 'PLAYER_TURN' && state.activePlayerId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border p-3.5 ${
                        isTurn ? 'border-amber-400 bg-amber-950/20' : 'border-stone-800 bg-stone-950/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${
                                p.connectionStatus === 'online' ? 'bg-emerald-400' : 'bg-red-500'
                              }`}
                            />
                            <span className="text-sm font-bold text-stone-100">{p.characterName}</span>
                            <span className="text-xs text-stone-400">({p.playerName})</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          title="Desvincular aparelho para reconexão"
                          onClick={async () => {
                            await masterApi.releaseParticipant(sessionId, p.id);
                            notify(`Vínculo de ${p.characterName} liberado.`);
                          }}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-red-300 cursor-pointer"
                        >
                          <UserX className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            emitCommand(
                              'master:set_control_mode',
                              { mode: 'PLAYER_TURN', activePlayerId: p.id },
                              `Turno liberado para ${p.characterName}.`
                            )
                          }
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            isTurn ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-amber-300 hover:bg-stone-700'
                          }`}
                        >
                          Dar Turno
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            emitCommand('master:set_player_permissions', {
                              participantId: p.id,
                              canMove: !p.canMove,
                              canRollDice: p.canRollDice,
                              requestedDice: p.requestedDice
                            })
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            p.canMove ? 'bg-emerald-600/30 text-emerald-300' : 'bg-stone-800 text-stone-400'
                          }`}
                        >
                          Movimento: {p.canMove ? 'ON' : 'OFF'}
                        </button>

                        <select
                          value={p.requestedDice || ''}
                          onChange={(e) => {
                            const val = (e.target.value || null) as DiceType | null;
                            emitCommand(
                              'master:set_player_permissions',
                              {
                                participantId: p.id,
                                canMove: p.canMove,
                                canRollDice: val ? true : p.canRollDice,
                                requestedDice: val
                              },
                              val ? `Solicitado ${val} para ${p.characterName}.` : undefined
                            );
                          }}
                          className="rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs text-stone-200"
                        >
                          <option value="">Pedir dado...</option>
                          {DICE_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              Pedir {d}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Atalho útil para testar controle de turnos antes da UI mobile */}
            {unlinkedChars.length > 0 && (
              <div className="mt-4 border-t border-stone-800 pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-stone-400">
                  <UserPlus className="h-3.5 w-3.5" />
                  Conectar personagem da campanha na sala (teste rápido):
                </p>
                <div className="flex flex-wrap gap-2">
                  {unlinkedChars.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => void handleSimulateJoin(ch.id, ch.name)}
                      className="rounded-lg bg-stone-800 px-2.5 py-1 text-xs text-stone-200 hover:bg-stone-700 cursor-pointer"
                    >
                      + {ch.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Log rápido de eventos críticos da sessão */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-400">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Eventos Recentes da Sessão
            </h3>
            <div className="max-h-40 space-y-1 overflow-y-auto text-xs text-stone-400">
              {state.recentEvents.slice(0, 8).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-2 border-b border-stone-800/60 py-1">
                  <span className="font-mono text-[11px] text-stone-300">{ev.type}</span>
                  <span className="text-[11px] text-stone-500">
                    {new Date(ev.createdAt).toLocaleTimeString('pt-BR')}
                  </span>
                </div>
              ))}
              {state.recentEvents.length === 0 && (
                <div className="flex items-center gap-1.5 text-stone-500">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Nenhum evento registrado ainda.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* COLUNA LATERAL DIREITA: Campo próprio de Dados */}
        <aside className="lg:col-span-12 xl:col-span-1 xl:sticky xl:top-6 xl:self-start">
          <QuickDiceRoller
            key={sessionId}
            mode="master"
            externalRolls={sessionRolls}
            onClearExternalRolls={() => setSessionRolls([])}
            onPublicRoll={handlePublicMasterRoll}
          />
        </aside>
      </main>
    </div>
  );
}
