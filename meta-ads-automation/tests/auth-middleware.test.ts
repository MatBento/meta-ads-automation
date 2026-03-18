import { describe, it, expect, beforeEach } from 'vitest';
import { login, initAuth } from '../src/core/auth-middleware';

describe('auth-middleware', () => {
  beforeEach(() => {
    // Limpar estado entre testes
    process.env.DASHBOARD_PASSWORD = 'test-password-123';
    initAuth();
  });

  it('login com senha correta retorna token', () => {
    const result = login('test-password-123');
    expect(result.success).toBe(true);
    expect(result.token).toBeDefined();
    expect(result.token!.length).toBe(64); // 32 bytes hex
  });

  it('login com senha incorreta retorna erro', () => {
    const result = login('wrong-password');
    expect(result.success).toBe(false);
    expect(result.message).toBe('Senha incorreta');
    expect(result.token).toBeUndefined();
  });

  it('login com senha vazia retorna erro', () => {
    const result = login('');
    expect(result.success).toBe(false);
  });

  it('gera tokens diferentes a cada login', () => {
    const result1 = login('test-password-123');
    const result2 = login('test-password-123');
    expect(result1.token).not.toBe(result2.token);
  });
});
