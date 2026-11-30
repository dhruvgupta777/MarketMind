import type {
  IntegrationDomain,
  IntegrationProvider,
  PrimaryIntegrationStatus,
  RegistryResponse,
  SystemHealthResponse,
} from '@/types/system';
import { apiClient } from './api';

export async function fetchSystemHealth(): Promise<SystemHealthResponse> {
  const response = await apiClient.get<SystemHealthResponse>('/health');
  return response.data;
}

export async function fetchIntegrationRegistry(filters?: {
  provider?: IntegrationProvider;
  domain?: IntegrationDomain;
  status?: PrimaryIntegrationStatus;
  search?: string;
}): Promise<RegistryResponse> {
  const response = await apiClient.get<RegistryResponse>('/integrations/registry', {
    params: filters,
  });
  return response.data;
}

export async function testScrapingDogConnection(): Promise<{
  ok: boolean;
  reachable: boolean;
  retrievedAt: string;
  latencyMs: number;
  account: {
    pack: string;
    requestLimit: number | null;
    requestUsed: number | null;
    concurrencyLimit: number | null;
    dailyCreditLimit: number | null;
    dailyCreditsUsed: number | null;
  };
}> {
  const response = await apiClient.post('/integrations/scrapingdog/test');
  return response.data;
}
