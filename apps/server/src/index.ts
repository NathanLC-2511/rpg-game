import { createServerApp } from './app.js';
import { logger } from './utils/logger.js';

const { httpServer, config } = createServerApp();

httpServer.listen(config.port, config.host, () => {
  logger.info('server.started', {
    localUrl: `http://localhost:${config.port}`,
    networkUrl: config.publicBaseUrl,
    authMode: config.authMode,
    dataDir: config.dataDir
  });
  console.log(`\n🎲 RPG Game (Painel do Mestre) rodando!`);
  console.log(`   Local:   http://localhost:${config.port}`);
  console.log(`   Rede Wi-Fi: ${config.publicBaseUrl}\n`);
});
