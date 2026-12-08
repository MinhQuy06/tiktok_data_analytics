import type {
  DataProviderName,
  NormalizedCreatorProfile,
  NormalizedProduct,
} from '@tiktok-intel/shared';

export interface ProviderResult<T> {
  data: T;
  provider: DataProviderName;
  requestId: string | null;
}

export interface TiktokDataProvider {
  readonly name: DataProviderName;
  getTopProducts(categoryId: string, limit: number): Promise<ProviderResult<NormalizedProduct[]>>;
  getCreatorProfile(username: string): Promise<ProviderResult<NormalizedCreatorProfile>>;
  healthCheck(): Promise<{ ok: boolean; provider: DataProviderName; detail?: string }>;
}
