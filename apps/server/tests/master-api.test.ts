import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createServerApp } from '../src/app.js';

function createTempEnv() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rpg-api-test-'));
  const uploadDir = path.join(dir, 'uploads');
  const dbPath = path.join(dir, 'test.db');
  return { dir, uploadDir, dbPath };
}

test('API HTTP do Mestre: campanhas, marcos, memória/contexto, snapshot, cenários híbridos, personagens e sessão', async () => {
  const { dir, uploadDir, dbPath } = createTempEnv();
  const instance = createServerApp({
    dataDir: dir,
    uploadDir,
    dbPath,
    port: 0,
    publicBaseUrl: 'http://localhost:3000',
    masterHeartbeatTimeoutMs: 500
  });

  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = instance.httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Validação de título curto (RF-01 negativo)
    const invalidRes = await fetch(`${baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'AB', theme: 'Fantasia' })
    });
    assert.equal(invalidRes.status, 400);

    // 2. Criar duas campanhas isoladas (RF-01)
    const c1Res = await fetch(`${baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'A Taverna Sombria',
        theme: 'Fantasia Medieval',
        summary: 'Noite chuvosa na fronteira.',
        basicRules: 'Use D20 para testes.'
      })
    });
    assert.equal(c1Res.status, 201);
    const { campaign: c1 } = await c1Res.json();

    const c2Res = await fetch(`${baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Ruínas de Ferro', theme: 'Steampunk' })
    });
    assert.equal(c2Res.status, 201);
    const { campaign: c2 } = await c2Res.json();

    // Arquivar campanha 2
    const archRes = await fetch(`${baseUrl}/api/campaigns/${c2.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' })
    });
    assert.equal(archRes.status, 200);

    const activeList = await (await fetch(`${baseUrl}/api/campaigns?status=active`)).json();
    assert.equal(activeList.campaigns.length, 1);
    assert.equal(activeList.campaigns[0].id, c1.id);

    // 3. Marcos obrigatórios: criar, reordenar e concluir (RF-02)
    const m1 = (await (await fetch(`${baseUrl}/api/campaigns/${c1.id}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Falar com o taverneiro', description: 'Descobrir o boato' })
    })).json()).milestone;

    const m2 = (await (await fetch(`${baseUrl}/api/campaigns/${c1.id}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Encontrar a chave', description: 'Atrás do barril' })
    })).json()).milestone;

    const reorderRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/milestones/reorder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: [m2.id, m1.id] })
    });
    assert.equal(reorderRes.status, 200);
    const reordered = await reorderRes.json();
    assert.equal(reordered.milestones[0].id, m2.id);

    const completeRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/milestones/${m2.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCompleted: true })
    });
    assert.equal(completeRes.status, 200);
    assert.equal((await completeRes.json()).milestone.isCompleted, true);

    // 4. Bíblia da Campanha e Contexto Estruturado (RF-05)
    const memRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/memory`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loreSummary: 'O reino está sob névoa eterna.',
        privateNotes: 'O taverneiro é o espião secreto.'
      })
    });
    assert.equal(memRes.status, 200);

    const t0 = performance.now();
    const ctxRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/context`);
    const elapsed = performance.now() - t0;
    assert.equal(ctxRes.status, 200);
    assert.ok(elapsed < 300, `GET /context levou ${elapsed}ms (> 300ms)`);
    const ctx = await ctxRes.json();
    assert.equal(ctx.memory.loreSummary, 'O reino está sob névoa eterna.');
    assert.equal(ctx.milestones.length, 2);

    // 5. Upload de imagem de cenário: rejeitar MIME inválido e aceitar PNG válido (RF-04)
    const badForm = new FormData();
    badForm.append('image', new Blob(['texto simples'], { type: 'text/plain' }), 'malicioso.txt');
    const badUpload = await fetch(`${baseUrl}/api/uploads/scenario-image`, {
      method: 'POST',
      body: badForm
    });
    assert.equal(badUpload.status, 415);

    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const okForm = new FormData();
    okForm.append('image', new Blob([pngHeader], { type: 'image/png' }), 'mapa.png');
    const okUpload = await fetch(`${baseUrl}/api/uploads/scenario-image`, {
      method: 'POST',
      body: okForm
    });
    assert.equal(okUpload.status, 201);
    const uploaded = await okUpload.json();
    assert.ok(uploaded.url.startsWith('/uploads/'));

    // 6. Criar cenários híbridos (tilemap + image_grid)
    const sc1Res = await fetch(`${baseUrl}/api/campaigns/${c1.id}/scenarios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Salão da Taverna',
        mode: 'tilemap',
        gridWidth: 12,
        gridHeight: 10,
        tilesetTheme: 'tavern',
        layers: {
          ground: Array.from({ length: 10 }, () => Array.from({ length: 12 }, () => 0)),
          obstacles: [{ x: 4, y: 4, type: 'table' }],
          dynamicElements: [{ id: 'trap-1', label: 'Alçapão', x: 6, y: 5, visible: false, icon: 'trapdoor' }],
          atmosphere: 'default'
        },
        spawnPoints: [{ x: 1, y: 1, label: 'Porta' }]
      })
    });
    assert.equal(sc1Res.status, 201);
    const { scenario: sc1 } = await sc1Res.json();

    const sc2Res = await fetch(`${baseUrl}/api/campaigns/${c1.id}/scenarios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mapa Ilustrado',
        mode: 'image_grid',
        gridWidth: 10,
        gridHeight: 8,
        tilesetTheme: 'custom',
        backgroundImageUrl: uploaded.url
      })
    });
    assert.equal(sc2Res.status, 201);

    // 7. Personagens + Snapshot (RF-03, RF-09)
    const charRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Aria', archetype: 'Maga', spriteId: 'hero-mage' })
    });
    assert.equal(charRes.status, 201);
    const { character } = await charRes.json();

    const snapRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/snapshot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentScenarioId: sc1.id, sessionNotes: 'Grupo pronto.' })
    });
    assert.equal(snapRes.status, 200);

    // 8. Abrir e encerrar sessão ao vivo (RF-06)
    const sessRes = await fetch(`${baseUrl}/api/campaigns/${c1.id}/sessions`, { method: 'POST' });
    assert.equal(sessRes.status, 201);
    const { session } = await sessRes.json();
    assert.equal(session.controlMode, 'LOCKED_NARRATION');
    assert.equal(session.roomCode.length, 6);

    // Confirmar personagem preservado
    const detail = (await (await fetch(`${baseUrl}/api/campaigns/${c1.id}`)).json()).campaign;
    assert.equal(detail.characters.length, 1);
    assert.equal(detail.characters[0].id, character.id);

    const closeRes = await fetch(`${baseUrl}/api/sessions/${session.id}/close`, { method: 'POST' });
    assert.equal(closeRes.status, 200);
    assert.equal((await closeRes.json()).status, 'closed');
  } finally {
    await instance.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
