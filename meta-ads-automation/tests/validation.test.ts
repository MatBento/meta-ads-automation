import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Replicar os schemas da api-routes para testar isoladamente
const tokenSchema = z.object({
  token: z.string().min(20, 'Token deve ter pelo menos 20 caracteres'),
});

const deploySchema = z.object({
  campaign: z.object({
    name: z.string().min(1).max(200).optional(),
    dailyBudget: z.number().int().min(100).max(10000000).optional(),
    objective: z.string().optional(),
    ageMin: z.number().int().min(13).max(65).optional(),
    ageMax: z.number().int().min(18).max(65).optional(),
    gender: z.number().int().min(0).max(2).optional(),
    cities: z.array(z.object({
      city: z.string().min(1),
      state: z.string().min(1),
    })).optional(),
    interests: z.array(z.string().min(1)).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }).optional(),
});

describe('tokenSchema', () => {
  it('aceita token valido', () => {
    const result = tokenSchema.safeParse({ token: 'EAABsbCS1iRQBOZCZAZBZCZCZABC123' });
    expect(result.success).toBe(true);
  });

  it('rejeita token muito curto', () => {
    const result = tokenSchema.safeParse({ token: 'short' });
    expect(result.success).toBe(false);
  });

  it('rejeita body sem token', () => {
    const result = tokenSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('rejeita token numerico', () => {
    const result = tokenSchema.safeParse({ token: 12345 });
    expect(result.success).toBe(false);
  });
});

describe('deploySchema', () => {
  it('aceita body vazio (usa defaults)', () => {
    const result = deploySchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('aceita config valida', () => {
    const result = deploySchema.safeParse({
      campaign: {
        name: 'Campanha Teste',
        dailyBudget: 5000,
        ageMin: 25,
        ageMax: 55,
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejeita budget negativo', () => {
    const result = deploySchema.safeParse({
      campaign: { dailyBudget: -100 },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita budget acima do maximo', () => {
    const result = deploySchema.safeParse({
      campaign: { dailyBudget: 99999999 },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita idade minima abaixo de 13', () => {
    const result = deploySchema.safeParse({
      campaign: { ageMin: 10 },
    });
    expect(result.success).toBe(false);
  });

  it('aceita cidades validas', () => {
    const result = deploySchema.safeParse({
      campaign: {
        cities: [{ city: 'Sao Paulo', state: 'SP' }],
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejeita cidade sem nome', () => {
    const result = deploySchema.safeParse({
      campaign: {
        cities: [{ city: '', state: 'SP' }],
      },
    });
    expect(result.success).toBe(false);
  });
});
