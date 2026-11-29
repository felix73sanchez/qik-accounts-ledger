import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

@Injectable()
export class RedisStringCache implements OnModuleDestroy {
  private readonly logger = new Logger(RedisStringCache.name);
  private readonly client: ReturnType<typeof createClient>;
  private readonly ttl: number;
  private readonly namespace: string;
  private connecting: Promise<boolean> | undefined;
  private retryAt = 0;
  private closed = false;

  constructor(config: ConfigService) {
    const ttl = Number(config.get('REDIS_CACHE_TTL_SECONDS', '30'));
    if (!Number.isInteger(ttl) || ttl < 0 || ttl > 300) {
      throw new Error(
        'El TTL del caché Redis debe ser un entero entre 0 y 300 segundos',
      );
    }
    this.ttl = config.get('NODE_ENV') === 'test' ? 0 : ttl;
    this.namespace =
      'qik:' + encodeURIComponent(config.get<string>('DB_NAME', 'qik_ledger'));
    this.client = createClient({
      socket: {
        host: config.get<string>('REDIS_HOST', '127.0.0.1'),
        port: Number(config.get('REDIS_PORT', '6379')),
        connectTimeout: 200,
        reconnectStrategy: false,
      },
      disableOfflineQueue: true,
    });
    this.client.on('error', () => {
      this.retryAt = Date.now() + 5_000;
      this.logger.warn('Redis no está disponible; se utilizará PostgreSQL');
    });
  }

  get enabled(): boolean {
    return this.ttl > 0 && !this.closed;
  }

  async read(key: string): Promise<string | null> {
    if (!(await this.ensureConnected())) return null;
    return this.withDeadline(() => this.client.get(`${this.namespace}:${key}`));
  }

  async write(key: string, value: string): Promise<void> {
    if (!(await this.ensureConnected())) return;
    await this.withDeadline(() =>
      this.client.set(`${this.namespace}:${key}`, value, {
        expiration: { type: 'EX', value: this.ttl },
      }),
    );
  }

  onModuleDestroy(): void {
    this.closed = true;
    if (this.client.isOpen) this.client.destroy();
  }

  private async withDeadline<T>(operation: () => Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      const deadline = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          this.retryAt = Date.now() + 5_000;
          if (this.client.isOpen) this.client.destroy();
          reject(new Error('El caché Redis superó el tiempo de espera'));
        }, 250);
        timer.unref();
      });
      return await Promise.race([operation(), deadline]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureConnected(): Promise<boolean> {
    if (!this.enabled) return false;
    if (this.client.isReady) return true;
    if (this.connecting) return this.connecting;
    if (this.retryAt > Date.now()) return false;

    this.connecting = this.client
      .connect()
      .then(() => this.client.isReady)
      .catch(() => {
        this.retryAt = Date.now() + 5_000;
        return false;
      })
      .finally(() => {
        this.connecting = undefined;
      });
    return this.connecting;
  }
}
