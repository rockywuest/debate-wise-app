import { describe, expect, it } from 'vitest';
import { InputValidator } from './inputValidation';

describe('InputValidator', () => {
  it('sanitizes and validates a safe argument', () => {
    const result = InputValidator.validateAndSanitizeArgument('This is a safe argument with enough length.');

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.sanitizedValue).toBe('This is a safe argument with enough length.');
  });

  it('rejects suspicious script content', () => {
    const result = InputValidator.validateAndSanitizeArgument('<script>alert(1)</script> unsafe text');

    expect(result.isValid).toBe(false);
    expect(result.errors.some((message) => message.includes('disallowed content'))).toBe(true);
  });

  it('rejects invalid source protocols', () => {
    const result = InputValidator.validateSourceUrl('javascript:alert(1)');

    expect(result.isValid).toBe(false);
    expect(result.errors.some((message) => message.includes('HTTP/HTTPS'))).toBe(true);
  });

  it('enforces rate limits', () => {
    const userId = `user-${Date.now()}`;
    const action = 'create_argument';

    const first = InputValidator.checkRateLimit(userId, action, 2, 60_000);
    const second = InputValidator.checkRateLimit(userId, action, 2, 60_000);
    const third = InputValidator.checkRateLimit(userId, action, 2, 60_000);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(third).toBe(false);
  });
});

describe('InputValidator plain-text handling', () => {
  it('keeps comparison operators and ampersands intact', () => {
    const result = InputValidator.validateAndSanitizeArgument('Tax < 20% & growth > 3 is plausible.');

    expect(result.isValid).toBe(true);
    expect(result.sanitizedValue).toBe('Tax < 20% & growth > 3 is plausible.');
  });

  it('does not flag ordinary text that merely contains "on...="', () => {
    const result = InputValidator.validateAndSanitizeArgument('If money = power, then everyone = equal is false.');

    expect(result.isValid).toBe(true);
  });

  it('normalises line endings and strips control characters', () => {
    const result = InputValidator.validateAndSanitizeArgument('  First line\r\nSecond\u0007 line  ');

    expect(result.sanitizedValue).toBe('First line\nSecond line');
  });

  it('localises messages to German when DE is the preferred language', () => {
    localStorage.setItem('debate-wise-language', 'de');
    const result = InputValidator.validateAndSanitizeArgument('short');
    localStorage.removeItem('debate-wise-language');

    expect(result.errors).toContain('Argument muss mindestens 10 Zeichen enthalten');
  });
});
