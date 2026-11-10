// src/dtos/push-notification.dto.ts

export interface SendPushNotificationDTO {
  tokens: string | string[]; // FCM device tokens
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
  category?: 'REMINDER' | 'ACTIVITY' | 'ALERT' | 'ANNOUNCEMENT';
}

export function validatePushPayload(payload: any): SendPushNotificationDTO {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Cuerpo de la petición inválido: se esperaba un objeto JSON');
  }
  if (!payload.tokens) {
    throw new Error('El campo "tokens" es obligatorio (token o lista de tokens de dispositivo)');
  }
  if (!payload.title || typeof payload.title !== 'string') {
    throw new Error('El campo "title" es obligatorio');
  }
  if (!payload.body || typeof payload.body !== 'string') {
    throw new Error('El campo "body" es obligatorio');
  }

  return {
    tokens: payload.tokens,
    title: payload.title.trim(),
    body: payload.body.trim(),
    data: payload.data || {},
    imageUrl: payload.imageUrl?.trim(),
    category: payload.category || 'REMINDER',
  };
}
