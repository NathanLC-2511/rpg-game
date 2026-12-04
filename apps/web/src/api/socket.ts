import { io, type Socket } from 'socket.io-client';

export function createMasterSocket(sessionId: string): Socket {
  return io('/session', {
    auth: {
      role: 'HOST_MASTER',
      sessionId
    },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000
  });
}
