import { describe, expect, it } from 'vitest';
import { classify } from '@/lib/ingestion/classify.js';

const src = (over = {}) => ({ default_category: 'world', region: 'global', tier: 2, region_scope: 'section', ...over });

describe('classify', () => {
  it('refines technology items into security / ai / startups', () => {
    expect(classify({ title: 'Ransomware gang hits hospital network' }, src({ default_category: 'technology' })).category).toBe('security');
    expect(classify({ title: 'OpenAI ships a new model for coding' }, src({ default_category: 'technology' })).category).toBe('ai');
    expect(classify({ title: 'Kochi startup raises $5M seed round' }, src({ default_category: 'technology' })).category).toBe('startups');
  });

  it('classifies sports sub-categories from a general sports feed', () => {
    expect(classify({ title: 'Kohli scores century as India win ODI' }, src({ default_category: 'sports' })).category).toBe('cricket');
    expect(classify({ title: 'Arsenal beat Chelsea in Premier League derby' }, src({ default_category: 'sports' })).category).toBe('football');
    expect(classify({ title: 'Verstappen wins Abu Dhabi Grand Prix' }, src({ default_category: 'sports' })).category).toBe('motorsport');
  });

  it('section feeds carry their region; Kerala implies India', () => {
    const r = classify({ title: 'Local body polls announced' }, src({ region: 'kerala' })).regions;
    expect(r.sort()).toEqual(['india', 'kerala']);
  });

  it('mixed-scope Indian feeds only tag India/Kerala when the item mentions it', () => {
    const mixed = src({ region: 'india', region_scope: 'mixed' });
    const global = classify({ title: 'Germany AfD ban debate intensifies' }, mixed);
    expect(global.regions).toEqual(['global']);
    expect(global.reasons).toContain('region:mixed-source-no-local-match');
    expect(classify({ title: 'RBI keeps repo rate unchanged' }, mixed).regions).toEqual(['india']);
    expect(classify({ title: 'Vizhinjam port gets new berth' }, mixed).regions.sort()).toEqual(['india', 'kerala']);
  });

  it('global feeds add India when the headline is about India, and keep global', () => {
    const r = classify({ title: 'India and EU sign trade pact' }, src()).regions;
    expect(r.sort()).toEqual(['global', 'india']);
  });

  it('detects editorial signals', () => {
    const c = classify({ title: 'Applications now open for AI grant', summary: 'Apply by 30 Jan 2027.' }, src({ default_category: 'startups', tier: 1 }));
    expect(c.signals).toEqual(expect.arrayContaining(['opportunity', 'deadline', 'official']));
    const rumour = classify({ title: 'Liverpool reportedly in talks to sign striker' }, src({ default_category: 'football' }));
    expect(rumour.signals).toEqual(expect.arrayContaining(['rumour', 'transfer_rumour']));
  });

  it('assigns product maturity for tech items only', () => {
    expect(classify({ title: 'Gemini feature now available to everyone' }, src({ default_category: 'technology' })).maturity).toBe('available');
    expect(classify({ title: 'New agent enters public preview' }, src({ default_category: 'tools' })).maturity).toBe('public_preview');
    expect(classify({ title: 'Company announces beta of new jets' }, src({ default_category: 'world' })).maturity).toBeNull();
  });
});
