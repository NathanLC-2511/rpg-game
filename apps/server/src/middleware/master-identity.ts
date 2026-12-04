import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/errors.js';

export interface MasterIdentity {
  id: string;
  name: string;
  role: 'master';
}

declare global {
  namespace Express {
    interface Request {
      master?: MasterIdentity;
    }
  }
}

export function createMasterIdentityMiddleware(authMode: 'local' | 'credentials') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (authMode === 'local') {
      req.master = {
        id: 'local-master-1',
        name: 'Mestre Local',
        role: 'master'
      };
      next();
      return;
    }

    // Reservado para ativação futura de autenticação por e-mail/senha (AUTH_MODE=credentials)
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Autenticação do Mestre necessária.'));
      return;
    }

    next(new HttpError(401, 'UNAUTHORIZED', 'Modo credentials configurado sem provedor de sessão ativo.'));
  };
}
