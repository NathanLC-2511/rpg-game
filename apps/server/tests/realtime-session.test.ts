import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { io as createClient } from 'socket.io-client';
import { createServerApp } from '../src/app.js';

function waitForEvent<T>(socket: ReturnType<typeof createClient>, event: string, timeoutMs = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout aguardando evento ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

test('Realtime Socket.IO: broadcast de turnos, isolamento de sala privada e trava automática por timeout do mestre', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rpg-ws-test-'));
  const instance = createServerApp({
    dataDir: dir,
    uploadDir: path.join(dir, 'uploads'),
    dbPath: path.join(dir, 'ws.db'),
    port: 0,
    publicBaseUrl: 'http://localhost:3000',
    masterHeartbeatTimeoutMs: 250
  });

  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = instance.httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  let masterSocket: ReturnType<typeof createClient> | null = null;
  let tabletopSocket: ReturnType<typeof createClient> | null = null;

  try {
    const cRes = await fetch(`${baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Mesa Tempo Real', theme: 'Fantasia' })
    });
    const { campaign } = await cRes.json();

    await fetch(`${baseUrl}/api/campaigns/${campaign.id}/memory`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loreSummary: 'Lore pública', privateNotes: 'SEGREDO_DO_MESTRE_XYZ' })
    });

    const sessRes = await fetch(`${baseUrl}/api/campaigns/${campaign.id}/sessions`, { method: 'POST' });
    const { session } = await sessRes.json();

    masterSocket = createClient(`${baseUrl}/session`, {
      auth: { role: 'HOST_MASTER', sessionId: session.id },
      transports: ['websocket']
    });
    const masterStatePromise = waitForEvent<Record<string, unknown>>(masterSocket, 'session:master_state');

    tabletopSocket = createClient(`${baseUrl}/session`, {
      auth: { role: 'TABLETOP_VIEW', roomCode: session.roomCode },
      transports: ['websocket']
    });
    const publicStatePromise = waitForEvent<Record<string, unknown>>(tabletopSocket, 'session:state');

    const [masterState, publicState] = await Promise.all([masterStatePromise, publicStatePromise]);
    assert.equal(masterState.privateNotes, 'SEGREDO_DO_MESTRE_XYZ');
    assert.equal(JSON.stringify(publicState).includes('SEGREDO_DO_MESTRE_XYZ'), false);

    // Visão pública não pode executar comando de mestre
    const forbiddenAck = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) => {
      tabletopSocket!.emit('master:set_control_mode', { mode: 'FREE_EXPLORATION' }, resolve);
    });
    assert.equal(forbiddenAck.ok, false);
    assert.equal(forbiddenAck.error?.code, 'FORBIDDEN');

    // Mestre libera exploração livre e mesa recebe atualização
    const freeStatePromise = waitForEvent<{ controlMode: string }>(tabletopSocket, 'session:state');
    const freeAck = await new Promise<{ ok: boolean }>((resolve) => {
      masterSocket!.emit('master:set_control_mode', { mode: 'FREE_EXPLORATION' }, resolve);
    });
    assert.equal(freeAck.ok, true);
    const updatedPublic = await freeStatePromise;
    assert.equal(updatedPublic.controlMode, 'FREE_EXPLORATION');

    // Visão pública não pode emitir rolagem pública de Mestre
    const forbiddenRollAck = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) => {
      tabletopSocket!.emit('master:roll_dice', { diceType: 'D20', count: 1, modifier: 0 }, resolve);
    });
    assert.equal(forbiddenRollAck.ok, false);
    assert.equal(forbiddenRollAck.error?.code, 'FORBIDDEN');

    // Payload inválido de rolagem pública do Mestre é rejeitado com VALIDATION_ERROR
    const invalidRollAck = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) => {
      masterSocket!.emit('master:roll_dice', { diceType: 'D20', count: 99, modifier: 0 }, resolve);
    });
    assert.equal(invalidRollAck.ok, false);
    assert.equal(invalidRollAck.error?.code, 'VALIDATION_ERROR');

    // Rolagem pública do Mestre é broadcastada em session:dice_rolled para salas pública e master
    const publicDicePromise = waitForEvent<{ id: string; actorRole: string; formula: string; result: number }>(
      tabletopSocket,
      'session:dice_rolled'
    );
    const masterDicePromise = waitForEvent<{ id: string; actorRole: string; formula: string; result: number }>(
      masterSocket,
      'session:dice_rolled'
    );
    const masterRollAck = await new Promise<{ ok: boolean; roll?: { id: string; formula: string; result: number } }>((resolve) => {
      masterSocket!.emit('master:roll_dice', { diceType: 'D6', count: 2, modifier: 3 }, resolve);
    });
    assert.equal(masterRollAck.ok, true);
    assert.equal(masterRollAck.roll?.formula, '2d6+3');
    const [publicDice, masterDice] = await Promise.all([publicDicePromise, masterDicePromise]);
    assert.equal(publicDice.id, masterRollAck.roll?.id);
    assert.equal(masterDice.id, masterRollAck.roll?.id);
    assert.equal(publicDice.actorRole, 'HOST_MASTER');
    assert.equal(publicDice.formula, '2d6+3');
    assert.ok(publicDice.result >= 5 && publicDice.result <= 15);

    // Simular queda do mestre -> servidor trava automaticamente após timeout configurado (250ms)
    const autoLockPromise = new Promise<{ controlMode: string; masterConnected: boolean }>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timeout esperando auto-lock')), 2000);
      tabletopSocket!.on('session:state', (st: { controlMode: string; masterConnected: boolean }) => {
        if (st.controlMode === 'LOCKED_NARRATION' && st.masterConnected === false) {
          clearTimeout(timer);
          resolve(st);
        }
      });
    });

    masterSocket.disconnect();
    const lockedAfterDrop = await autoLockPromise;
    assert.equal(lockedAfterDrop.controlMode, 'LOCKED_NARRATION');
    assert.equal(lockedAfterDrop.masterConnected, false);
  } finally {
    masterSocket?.disconnect();
    tabletopSocket?.disconnect();
    await instance.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
