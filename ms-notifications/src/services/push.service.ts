// src/services/push.service.ts
import { admin, isFirebaseInitialized } from '../config/firebase.config.js';
import type { SendPushNotificationDTO } from '../dtos/push-notification.dto.js';

export class PushNotificationService {
  public async sendPush(dto: SendPushNotificationDTO): Promise<{
    success: boolean;
    successCount: number;
    failureCount: number;
    error?: string;
  }> {
    const tokens = Array.isArray(dto.tokens) ? dto.tokens : [dto.tokens];

    if (tokens.length === 0) {
      return { success: false, successCount: 0, failureCount: 0, error: 'No tokens provided' };
    }

    if (isFirebaseInitialized && admin.apps.length > 0) {
      try {
        const message: admin.messaging.MulticastMessage = {
          tokens,
          notification: {
            title: dto.title,
            body: dto.body,
            imageUrl: dto.imageUrl,
          },
          data: {
            category: dto.category || 'REMINDER',
            ...dto.data,
          },
          android: {
            priority: 'high',
            notification: {
              sound: 'default',
              channelId: 'pedagogical_alerts',
            },
          },
          apns: {
            payload: {
              aps: {
                sound: 'default',
                badge: 1,
              },
            },
          },
        };

        const batchResponse = await admin.messaging().sendEachForMulticast(message);
        console.log(
          `[PushService FCM] Push sent: ${batchResponse.successCount} succeeded, ${batchResponse.failureCount} failed.`
        );

        return {
          success: batchResponse.successCount > 0,
          successCount: batchResponse.successCount,
          failureCount: batchResponse.failureCount,
        };
      } catch (fcmError: any) {
        console.error('[PushService FCM Error]', fcmError);
        return {
          success: false,
          successCount: 0,
          failureCount: tokens.length,
          error: fcmError?.message || String(fcmError),
        };
      }
    } else {
      // Mock / Simulación en desarrollo
      console.log(
        `[PushService MOCK] 📱 Push to ${tokens.length} device(s) | "${dto.title}": ${dto.body} [Category: ${dto.category}]`
      );
      return {
        success: true,
        successCount: tokens.length,
        failureCount: 0,
      };
    }
  }
}

export const pushService = new PushNotificationService();
