import type { EnvBindings } from '../env';
import { MockTiktokDataProvider } from './mock-provider';
import { TikTodayDataProvider } from './tiktoday-provider';
import type { TiktokDataProvider } from './types';

export function createDataProvider(env: EnvBindings): TiktokDataProvider {
  const mode = (env.DATA_PROVIDER_MODE ?? 'mock').toLowerCase();

  if (mode === 'tiktoday' && env.TIKTODAY_API_KEY) {
    return new TikTodayDataProvider({
      baseUrl: env.TIKTODAY_BASE_URL ?? 'https://api.tiktoday.example/v1',
      apiKey: env.TIKTODAY_API_KEY,
    });
  }

  return new MockTiktokDataProvider();
}
