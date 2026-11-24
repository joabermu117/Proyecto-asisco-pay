// src/services/queue.service.ts
import { EventEmitter } from 'node:events';

export type QueueTaskType = 'EMAIL' | 'WEBSOCKET';

export interface Task<T = any> {
  id: string;
  type: QueueTaskType;
  payload: T;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  lastError?: string;
  status: 'WAITING' | 'ACTIVE' | 'COMPLETED' | 'FAILED';
}

export type TaskHandler<T = any> = (payload: T) => Promise<any>;

export class InMemoryQueueService extends EventEmitter {
  private queue: Task[] = [];
  private activeCount = 0;
  private readonly concurrency: number;
  private isProcessing = false;
  private handlers = new Map<string, TaskHandler>();
  private completedHistory: Task[] = [];
  private failedHistory: Task[] = [];

  constructor(concurrency = 5) {
    super();
    this.concurrency = concurrency;
  }

  public registerHandler(type: QueueTaskType, handler: TaskHandler): void {
    this.handlers.set(type, handler);
  }

  public enqueue<T>(type: QueueTaskType, payload: T, maxAttempts = 3): Task<T> {
    const task: Task<T> = {
      id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      payload,
      attempts: 0,
      maxAttempts,
      createdAt: new Date(),
      status: 'WAITING',
    };

    this.queue.push(task);
    this.emit('enqueued', task);
    void this.processNext();
    return task;
  }

  private async processNext(): Promise<void> {
    if (
      this.isProcessing ||
      this.activeCount >= this.concurrency ||
      this.queue.length === 0
    ) {
      return;
    }

    const task = this.queue.shift();
    if (!task) return;

    this.activeCount++;
    task.status = 'ACTIVE';
    task.attempts++;

    const handler = this.handlers.get(task.type);
    if (!handler) {
      task.status = 'FAILED';
      task.lastError = `No handler registered for task type: ${task.type}`;
      this.failedHistory.push(task);
      this.activeCount--;
      void this.processNext();
      return;
    }

    try {
      await handler(task.payload);
      task.status = 'COMPLETED';
      this.completedHistory.push(task);
      if (this.completedHistory.length > 200) this.completedHistory.shift();
      this.emit('completed', task);
    } catch (error: any) {
      const errorMessage = error?.message || String(error);
      task.lastError = errorMessage;
      console.error(
        `[Queue] Task ${task.id} (${task.type}) failed on attempt ${task.attempts}/${task.maxAttempts}:`,
        errorMessage
      );

      if (task.attempts < task.maxAttempts) {
        const delayMs = Math.pow(2, task.attempts) * 1000;
        task.status = 'WAITING';
        setTimeout(() => {
          this.queue.push(task);
          void this.processNext();
        }, delayMs);
      } else {
        task.status = 'FAILED';
        this.failedHistory.push(task);
        if (this.failedHistory.length > 200) this.failedHistory.shift();
        this.emit('failed', task);
      }
    } finally {
      this.activeCount--;
      void this.processNext();
    }
  }

  public getStats() {
    return {
      waiting: this.queue.length,
      active: this.activeCount,
      completed: this.completedHistory.length,
      failed: this.failedHistory.length,
      recentCompleted: this.completedHistory.slice(-10),
      recentFailed: this.failedHistory.slice(-10),
    };
  }
}

export const queueService = new InMemoryQueueService(5);
