// ==========================================
// COMMON & BASE TYPES — VIP Reseller API
// ==========================================

export interface VipResellerConfig {
  apiId: string;
  apiKey: string;
  baseUrl?: string;
}

export type TransactionStatus =
  | 'waiting'
  | 'processing'
  | 'success'
  | 'error'
  | 'partial'
  | (string & {});

export type ServiceStatus = 'available' | 'empty' | (string & {});

export interface PriceTier {
  basic: number;
  premium: number;
  special: number;
}

export interface VipApiResponse<T> {
  result: boolean;
  data: T;
  message: string;
}

// ==========================================
// 1. PROFILE
// ==========================================

export interface ProfileData {
  full_name: string;
  username: string;
  balance: number;
  point: number;
  level: string;
  registered: string;
}

export type ProfileResponse = VipApiResponse<ProfileData>;

// ==========================================
// 2. PREPAID (Pulsa, Paket Data, PPOB)
// ==========================================

export interface PrepaidOrderRequest {
  service: string;
  data_no: string;
}

export interface PrepaidOrderData {
  trxid: string;
  data: string;
  code: string;
  service: string;
  status: TransactionStatus;
  note: string;
  balance: number;
  price: number;
}

export interface PrepaidStatusRequest {
  trxid?: string;
  limit?: number;
}

export interface PrepaidStatusItem {
  trxid: string;
  data: string;
  code: string;
  service: string;
  status: TransactionStatus;
  note: string;
  price: number;
}

export interface PrepaidServicesRequest {
  filter_type?: 'brand' | 'category' | 'prepost' | 'type' | (string & {});
  filter_value?: string;
  filter_status?: ServiceStatus;
}

export interface PrepaidServiceItem {
  brand: string;
  code: string;
  name: string;
  note: string;
  price: PriceTier;
  status: ServiceStatus;
  multi_trx: boolean;
  /** Catatan: ejaan mengikuti response resmi API VIP Reseller */
  maintenace: string;
  category: string;
  prepost: string;
  type: string;
}

export type PrepaidOrderResponse = VipApiResponse<PrepaidOrderData>;
export type PrepaidStatusResponse = VipApiResponse<PrepaidStatusItem[]>;
export type PrepaidServicesResponse = VipApiResponse<PrepaidServiceItem[]>;

// ==========================================
// 3. SOCIAL MEDIA (SMM)
// ==========================================

export interface SocialOrderRequest {
  service: string;
  data: string;
  quantity: number;
}

export interface SocialOrderData {
  trxid: string;
  data: string;
  service: string;
  quantity: number;
  status: TransactionStatus;
  note: string;
  balance: number;
  price: number;
}

export interface SocialStatusRequest {
  trxid?: string;
  limit?: number;
}

export interface SocialStatusItem {
  trxid: string;
  data: string;
  service: string;
  quantity: number;
  status: TransactionStatus;
  remain: number;
  count: number;
  note: string;
  price: number;
}

export interface SocialServicesRequest {
  filter_type?: 'category' | (string & {});
  filter_value?: string;
  filter_status?: ServiceStatus;
}

export interface SocialServiceItem {
  category: string;
  id: string;
  max: number;
  min: number;
  name: string;
  note: string;
  price: PriceTier;
  status: ServiceStatus;
}

export type SocialOrderResponse = VipApiResponse<SocialOrderData>;
export type SocialStatusResponse = VipApiResponse<SocialStatusItem[]>;
export type SocialServicesResponse = VipApiResponse<SocialServiceItem[]>;

// ==========================================
// 4. GAME FEATURE (Topup, Joki, Stok, Nickname)
// ==========================================

export interface GameOrderRequest {
  service: string;
  data_no: string;
  data_zone?: string;
  additional_data?: string;
}

export interface GameOrderData {
  trxid: string;
  data: string;
  zone?: string;
  additional_data?: string;
  service: string;
  status: TransactionStatus;
  note: string;
  balance: number;
  price: number;
}

export interface GameStatusRequest {
  trxid?: string;
  limit?: number;
}

export interface GameStatusItem {
  trxid: string;
  data: string;
  zone?: string;
  service: string;
  status: TransactionStatus;
  note: string;
  price: number;
}

export interface GameServicesRequest {
  filter_type?: 'game' | (string & {});
  filter_value?: string;
  filter_status?: ServiceStatus;
}

export interface GameServiceItem {
  code: string;
  game: string;
  name: string;
  price: PriceTier;
  description: string;
  server: string;
  status: ServiceStatus;
}

export interface GameStockData {
  code: string;
  name: string;
  price: PriceTier;
  description: string;
  stock: number;
  server: number | string;
  status: ServiceStatus;
}

export interface GameNicknameRequest {
  code: string;
  target: string;
  additional_target?: string;
}

export interface GameNicknameResponse extends VipApiResponse<string> {
  country?: {
    code: string;
    name: string;
  };
}

export type GameOrderResponse = VipApiResponse<GameOrderData>;
export type GameStatusResponse = VipApiResponse<GameStatusItem[]>;
export type GameServicesResponse = VipApiResponse<GameServiceItem[]>;
export type GameStockResponse = VipApiResponse<GameStockData>;

// ==========================================
// 5. WEBHOOK / CALLBACK PAYLOADS
// ==========================================

export interface PrepaidCallbackItem {
  trxid: string;
  data: string;
  service: string;
  status: TransactionStatus;
  note: string;
  price: number;
}

export interface PrepaidCallbackPayload {
  result: boolean;
  data: PrepaidCallbackItem[];
  message: string;
}

export interface GameCallbackItem {
  trxid: string;
  data: string;
  zone?: string;
  service: string;
  status: TransactionStatus;
  note: string;
  price: number;
}

export interface GameCallbackPayload {
  data: GameCallbackItem;
}

export type VipWebhookPayload = PrepaidCallbackPayload | GameCallbackPayload;
