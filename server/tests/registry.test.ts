import { describe, expect, it } from 'vitest';
import {
  API_INTEGRATION_REGISTRY,
  getIntegrationById,
  getRegistrySummary,
  listIntegrations,
} from '../src/integrations/registry.js';
import { SCRAPINGDOG_ENDPOINTS } from '../src/integrations/scrapingdog/endpoints.js';

describe('API Integration Registry (Audited Scope)', () => {
  it('contains unique IDs for all 25 ScrapingDog endpoints plus NSE, BSE, and Gemini AI', () => {
    const ids = API_INTEGRATION_REGISTRY.map((entry) => entry.id);
    const uniqueIds = new Set(ids);

    expect(uniqueIds.size).toBe(ids.length);
    expect(Object.keys(SCRAPINGDOG_ENDPOINTS)).toHaveLength(25);

    // Ensure irrelevant e-commerce / maps endpoints were removed
    expect(getIntegrationById('scrapingdog.google_maps_search')).toBeUndefined();
    expect(getIntegrationById('scrapingdog.amazon_search')).toBeUndefined();
    expect(getIntegrationById('scrapingdog.flipkart_search')).toBeUndefined();

    // Ensure Bing and Brave Search are present
    expect(getIntegrationById('scrapingdog.bing_search')).toBeDefined();
    expect(getIntegrationById('scrapingdog.brave_search')).toBeDefined();

    const summary = getRegistrySummary();
    expect(summary.byProvider.scrapingdog).toBe(25);
    expect(summary.byProvider.nse_india).toBe(5);
    expect(summary.byProvider.bse_india).toBe(2);
    expect(summary.byProvider.llm_gemini).toBe(1);
    expect(summary.totalIntegrations).toBe(33);
  });

  it('reports truthful multi-stage flags without confusing API keys with working integrations', () => {
    const bhavcopy = getIntegrationById('nse.bhavcopy');
    expect(bhavcopy?.flags.registered).toBe(true);
    expect(bhavcopy?.flags.implemented).toBe(true);
    expect(bhavcopy?.flags.tested).toBe(true);
    expect(bhavcopy?.flags.integrated).toBe(true);

    const trends = getIntegrationById('scrapingdog.google_trends');
    expect(trends?.flags.failed).toBe(true);
    expect(trends?.status).toBe('failed');

    const bse = getIntegrationById('bse.corporate_announcements');
    expect(bse?.flags.implemented).toBe(false);
    expect(bse?.flags.tested).toBe(false);
    expect(bse?.flags.integrated).toBe(false);
  });

  it('supports filtering by provider and domain', () => {
    const social = listIntegrations({ provider: 'scrapingdog', domain: 'social_intelligence' });
    expect(social).toHaveLength(7);

    const companyResearch = listIntegrations({
      provider: 'scrapingdog',
      domain: 'company_research',
    });
    expect(companyResearch).toHaveLength(7);
  });
});
