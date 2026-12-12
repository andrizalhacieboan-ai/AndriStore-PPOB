import crypto from 'node:crypto';
import type {
  GameNicknameRequest,
  GameNicknameResponse,
  GameOrderRequest,
  GameOrderResponse,
  GameServicesRequest,
  GameServicesResponse,
  GameStatusRequest,
  GameStatusResponse,
  GameStockResponse,
  PrepaidOrderRequest,
  PrepaidOrderResponse,
  PrepaidServicesRequest,
  PrepaidServicesResponse,
  PrepaidStatusRequest,
  PrepaidStatusResponse,
  ProfileResponse,
  SocialOrderRequest,
  SocialOrderResponse,
  SocialServicesRequest,
  SocialServicesResponse,
  SocialStatusRequest,
  SocialStatusResponse,
  VipResellerConfig,
} from './types.js';

export class VipReseller {
  private readonly apiId: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor({
    apiId,
    apiKey,
    baseUrl = 'https://vip-reseller.co.id/api',
  }: VipResellerConfig) {
    if (!apiId || !apiKey) {
      throw new Error('apiId dan apiKey wajib diisi.');
    }
    this.apiId = apiId;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  private generateSign(): string {
    return crypto
      .createHash('md5')
      .update(`${this.apiId}${this.apiKey}`)
      .digest('hex');
  }

  private async request<TResponse>(
    endpoint: string,
    params: Record<string, string | number | boolean | undefined> = {},
  ): Promise<TResponse> {
    const body = new URLSearchParams();
    body.append('key', this.apiKey);
    body.append('sign', this.generateSign());

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        body.append(key, String(value));
      }
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
    }

    return (await response.json()) as TResponse;
  }

  // ==========================================
  // 1. PROFILE
  // ==========================================

  public async getProfile(): Promise<ProfileResponse> {
    return this.request<ProfileResponse>('/profile');
  }

  // ==========================================
  // 2. PREPAID
  // ==========================================

  public async prepaidOrder(
    params: PrepaidOrderRequest,
  ): Promise<PrepaidOrderResponse> {
    return this.request<PrepaidOrderResponse>('/prepaid', {
      type: 'order',
      ...params,
    });
  }

  public async prepaidStatus(
    params: PrepaidStatusRequest = {},
  ): Promise<PrepaidStatusResponse> {
    return this.request<PrepaidStatusResponse>('/prepaid', {
      type: 'status',
      ...params,
    });
  }

  public async prepaidServices(
    params: PrepaidServicesRequest = {},
  ): Promise<PrepaidServicesResponse> {
    return this.request<PrepaidServicesResponse>('/prepaid', {
      type: 'services',
      ...params,
    });
  }

  // ==========================================
  // 3. SOCIAL MEDIA
  // ==========================================

  public async socialOrder(
    params: SocialOrderRequest,
  ): Promise<SocialOrderResponse> {
    return this.request<SocialOrderResponse>('/social-media', {
      type: 'order',
      ...params,
    });
  }

  public async socialStatus(
    params: SocialStatusRequest = {},
  ): Promise<SocialStatusResponse> {
    return this.request<SocialStatusResponse>('/social-media', {
      type: 'status',
      ...params,
    });
  }

  public async socialServices(
    params: SocialServicesRequest = {},
  ): Promise<SocialServicesResponse> {
    return this.request<SocialServicesResponse>('/social-media', {
      type: 'services',
      ...params,
    });
  }

  // ==========================================
  // 4. GAME FEATURE
  // ==========================================

  public async gameOrder(params: GameOrderRequest): Promise<GameOrderResponse> {
    return this.request<GameOrderResponse>('/game-feature', {
      type: 'order',
      ...params,
    });
  }

  public async gameStatus(
    params: GameStatusRequest = {},
  ): Promise<GameStatusResponse> {
    return this.request<GameStatusResponse>('/game-feature', {
      type: 'status',
      ...params,
    });
  }

  public async gameServices(
    params: GameServicesRequest = {},
  ): Promise<GameServicesResponse> {
    return this.request<GameServicesResponse>('/game-feature', {
      type: 'services',
      ...params,
    });
  }

  public async gameStock(service: string): Promise<GameStockResponse> {
    return this.request<GameStockResponse>('/game-feature', {
      type: 'stock',
      service,
    });
  }

  public async gameNickname(
    params: GameNicknameRequest,
  ): Promise<GameNicknameResponse> {
    return this.request<GameNicknameResponse>('/game-feature', {
      type: 'get-nickname',
      ...params,
    });
  }
}
