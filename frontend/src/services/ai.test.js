import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateRecipes, clearRecipeCache } from './ai';

function mockGeminiResponse(recipes) {
    return {
        ok: true,
        status: 200,
        json: async () => ({
            candidates: [{ content: { parts: [{ text: JSON.stringify(recipes) }] } }],
        }),
    };
}

const SAMPLE_RECIPES = [
    { ad: 'Tarif 1', malzeme: ['a'], süre: 10, kalori: 100, adımlar: ['x'] },
    { ad: 'Tarif 2', malzeme: ['b'], süre: 15, kalori: 200, adımlar: ['y'] },
    { ad: 'Tarif 3', malzeme: ['c'], süre: 20, kalori: 300, adımlar: ['z'] },
];

const fridgeItems = [
    { urun_adi: 'Tavuk Göğsü', miktar: 400, birim: 'gram' },
    { urun_adi: 'Süt', miktar: 1, birim: 'litre' },
];

describe('ai.js — diyet + kalori senaryoları', () => {
    beforeEach(() => {
        clearRecipeCache();
        vi.restoreAllMocks();
    });

    it('Senaryo 1: normal diyet, kalori hedefi yok — kısıtlama cümlesi eklenmez', async () => {
        let capturedBody;
        globalThis.fetch = vi.fn(async (_url, options) => {
            capturedBody = JSON.parse(options.body);
            return mockGeminiResponse(SAMPLE_RECIPES);
        });

        const recipes = await generateRecipes(fridgeItems, { diyetTercihi: 'normal' });

        expect(recipes).toHaveLength(3);
        const prompt = capturedBody.contents[0].parts[0].text;
        expect(prompt).not.toMatch(/vegan|vejetaryen|glutensiz/i);
        expect(prompt).not.toMatch(/kalori hedefi/i);
    });

    it('Senaryo 2: vegan diyet + kalori hedefi — her iki kısıtlama da prompta eklenir', async () => {
        let capturedBody;
        globalThis.fetch = vi.fn(async (_url, options) => {
            capturedBody = JSON.parse(options.body);
            return mockGeminiResponse(SAMPLE_RECIPES);
        });

        await generateRecipes(fridgeItems, { diyetTercihi: 'vegan', kaloriHedefi: 1800, gunlukYakitKalori: 200 });

        const prompt = capturedBody.contents[0].parts[0].text;
        expect(prompt).toMatch(/vegan olmalı/);
        expect(prompt).toMatch(/1800 kcal/);
        expect(prompt).toMatch(/200 kcal/);
    });

    it('Senaryo 3: vejetaryen diyet + bozulacak ürün önceliği birlikte çalışır', async () => {
        let capturedBody;
        globalThis.fetch = vi.fn(async (_url, options) => {
            capturedBody = JSON.parse(options.body);
            return mockGeminiResponse(SAMPLE_RECIPES);
        });

        await generateRecipes(fridgeItems, {
            diyetTercihi: 'vejetaryen',
            expiringItems: [{ urun_adi: 'Süt' }],
        });

        const prompt = capturedBody.contents[0].parts[0].text;
        expect(prompt).toMatch(/vejetaryen olmalı/);
        expect(prompt).toMatch(/Süt/);
        expect(prompt).toMatch(/öncelikli/);
    });

    it('Senaryo 4: glutensiz diyet + yüksek kalori bütçesi doğru hesaplanır', async () => {
        let capturedBody;
        globalThis.fetch = vi.fn(async (_url, options) => {
            capturedBody = JSON.parse(options.body);
            return mockGeminiResponse(SAMPLE_RECIPES);
        });

        await generateRecipes(fridgeItems, { diyetTercihi: 'glutensiz', kaloriHedefi: 2500, gunlukYakitKalori: 600 });

        const prompt = capturedBody.contents[0].parts[0].text;
        expect(prompt).toMatch(/glutensiz olmalı/);
        expect(prompt).toMatch(/3100 kcal/); // 2500 + 600 kalan bütçe
    });

    it('Senaryo 5: diyet/kalori fark etmeksizin bozuk AI yanıtı PARSE_ERROR fırlatır', async () => {
        globalThis.fetch = vi.fn(async () => ({
            ok: true,
            status: 200,
            json: async () => ({
                candidates: [{ content: { parts: [{ text: 'JSON DEĞİL' }] } }],
            }),
        }));

        await expect(
            generateRecipes(fridgeItems, { diyetTercihi: 'vegan', kaloriHedefi: 2000 })
        ).rejects.toMatchObject({ code: 'PARSE_ERROR' });
    });

    it('Senaryo 6: Gemini 503 (model yoğun) döndürünce bir kez daha denenir ve başarılı olur', async () => {
        let callCount = 0;
        globalThis.fetch = vi.fn(async () => {
            callCount++;
            if (callCount === 1) {
                return {
                    ok: false,
                    status: 503,
                    text: async () => JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE' } }),
                };
            }
            return mockGeminiResponse(SAMPLE_RECIPES);
        });

        const recipes = await generateRecipes(fridgeItems, { diyetTercihi: 'normal' });

        expect(callCount).toBe(2);
        expect(recipes).toHaveLength(3);
    });
});
