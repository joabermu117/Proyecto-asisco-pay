// src/services/websocket.service.ts
import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { ENV } from '../config/env.config.js';

export const FOUNDATION_ROOM = 'room:fundacion';

export type FoundationSocketEvent =
  | 'alerta:bandera-roja'
  | 'alerta:solicitud-contacto'
  | 'estudiante:logro';

export class WebSocketService {
  private io: SocketIOServer | null = null;
  private emittedEventsHistory: Array<{
    event: string;
    room: string;
    payload: any;
    timestamp: Date;
  }> = [];

  /**
   * Inicializa el servidor Socket.IO sobre el servidor HTTP de Express
   */
  public init(httpServer: HttpServer): SocketIOServer {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST'],
      },
    });

    // Middleware de autenticación JWT / API Key
    this.io.use((socket: Socket, next) => {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
        (socket.handshake.query?.token as string | undefined);

      const apiKey =
        socket.handshake.auth?.apiKey ||
        (socket.handshake.headers?.['x-api-key'] as string | undefined);

      if (apiKey && apiKey === ENV.NOTIFICATION_API_KEY) {
        socket.data.authenticated = true;
        socket.data.roles = ['ADMIN'];
        return next();
      }

      if (token) {
        try {
          const parts = String(token).split('.');
          if (parts.length === 3 && parts[1]) {
            const decoded = JSON.parse(
              Buffer.from(parts[1], 'base64').toString('utf-8')
            );
            const roles: string[] =
              decoded.roles || (decoded.rol ? [decoded.rol] : []);
            socket.data.user = decoded;
            socket.data.roles = roles.map((r) => String(r).toUpperCase());
            socket.data.authenticated = true;
            return next();
          }
        } catch {
          // Si falla el parseo en modo desarrollo se permite conexión para pruebas
        }
      }

      // En modo desarrollo/demostración permitir la conexión y unir a room:fundacion
      if (ENV.isDevelopment || ENV.isTest) {
        socket.data.authenticated = true;
        socket.data.roles = ['ADMINISTRADOR', 'TALLERISTA'];
        return next();
      }

      return next(new Error('Token JWT requerido para conectar al WebSocket de la Fundación'));
    });

    this.io.on('connection', (socket: Socket) => {
      // Unir automáticamente a la sala global de la fundación
      socket.join(FOUNDATION_ROOM);
      console.log(
        `[WebSocket] Cliente conectado (${socket.id}) -> Unido a "${FOUNDATION_ROOM}"`
      );

      socket.on('join:fundacion', () => {
        socket.join(FOUNDATION_ROOM);
        socket.emit('joined', { room: FOUNDATION_ROOM });
      });

      socket.on('disconnect', () => {
        console.log(`[WebSocket] Cliente desconectado (${socket.id})`);
      });
    });

    console.log(
      `[WebSocket] Servidor Socket.IO listo. Sala global activa: "${FOUNDATION_ROOM}"`
    );
    return this.io;
  }

  /**
   * Emite un evento en tiempo real a la sala room:fundacion
   */
  public emitToFoundation(event: FoundationSocketEvent | string, payload: any): boolean {
    const entry = {
      event,
      room: FOUNDATION_ROOM,
      payload,
      timestamp: new Date(),
    };
    this.emittedEventsHistory.push(entry);
    if (this.emittedEventsHistory.length > 100) {
      this.emittedEventsHistory.shift();
    }

    if (this.io) {
      this.io.to(FOUNDATION_ROOM).emit(event, payload);
      console.log(
        `[WebSocket EMIT] 🔔 Evento "${event}" emitido a "${FOUNDATION_ROOM}"`
      );
      return true;
    } else {
      console.log(
        `[WebSocket MOCK] 🔔 Evento "${event}" para "${FOUNDATION_ROOM}":`,
        JSON.stringify(payload).slice(0, 180)
      );
      return true;
    }
  }

  public emitRedFlagAlert(payload: any): boolean {
    return this.emitToFoundation('alerta:bandera-roja', payload);
  }

  public emitContactRequestAlert(payload: any): boolean {
    return this.emitToFoundation('alerta:solicitud-contacto', payload);
  }

  public emitStudentAchievement(payload: any): boolean {
    return this.emitToFoundation('estudiante:logro', payload);
  }

  public getStats() {
    const connectedCount = this.io ? this.io.engine.clientsCount : 0;
    return {
      connectedClients: connectedCount,
      room: FOUNDATION_ROOM,
      recentEvents: this.emittedEventsHistory.slice(-10),
    };
  }
}

export const webSocketService = new WebSocketService();
