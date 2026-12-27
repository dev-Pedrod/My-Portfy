import { describe, expect, it } from 'vitest';

import {
  todayISODate,
  validateBirthDate,
  validateEmail,
  validateFullName,
  validatePassword,
  validateUsername,
} from './validation';

describe('validation', () => {
  it('username espelha o NameValidator do back-end', () => {
    expect(validateUsername('joao.pedro-1_2')).toBeNull();
    expect(validateUsername('qa test!')).not.toBeNull();
    expect(validateUsername('.joao')).not.toBeNull();
    expect(validateUsername('joao..pedro')).not.toBeNull();
    expect(validateUsername('a')).not.toBeNull();
    expect(validateUsername('a'.repeat(17))).not.toBeNull();
    expect(validateUsername('')).not.toBeNull();
    // Separador obrigatório no grupo: sem backtracking exponencial
    // em entrada longa inválida (espelho do NameValidator).
    expect(validateUsername('a'.repeat(10_000) + '!')).not.toBeNull();
    expect(validateFullName('João  Pedro')).not.toBeNull();
    expect(validateFullName("Maria D'Ávila")).toBeNull();
  });

  // Fronteira do mínimo de 3 caracteres (#944): 2 recusa com a
  // mensagem nova, 3 aceita.
  it('username exige mínimo de 3 caracteres (#944)', () => {
    expect(validateUsername('ab')).toBe(
      'O nome de usuário deve ter entre 3 e 16 caracteres.',
    );
    expect(validateUsername('a1')).toBe(
      'O nome de usuário deve ter entre 3 e 16 caracteres.',
    );
    expect(validateUsername('abc')).toBeNull();
    expect(validateUsername('a1b')).toBeNull();
  });

  it('nome, e-mail e senha espelham o back-end', () => {
    expect(validateFullName('João Pedro')).toBeNull();
    expect(validateFullName('João123')).not.toBeNull();
    expect(validateFullName('')).not.toBeNull();
    expect(validateEmail('joao@example.com')).toBeNull();
    expect(validateEmail('joao@')).not.toBeNull();
    expect(validatePassword('Senha@123')).toBeNull();
    expect(validatePassword('Senha123')).not.toBeNull();
    expect(validatePassword('senha123')).not.toBeNull();
    expect(validatePassword('SENHA123')).not.toBeNull();
    expect(validatePassword('Senha 123')).not.toBeNull();
    expect(validatePassword('Se1')).not.toBeNull();
  });

  it('data de nascimento não pode ser futura', () => {
    expect(validateBirthDate('')).toBeNull();
    expect(validateBirthDate(todayISODate())).toBeNull();
    expect(validateBirthDate('2099-01-01')).not.toBeNull();
  });
});
