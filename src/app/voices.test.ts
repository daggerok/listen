/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { voiceGender } from './voices';

const g = (name: string) => voiceGender({ name });

test('voiceGender: Chrome Google voices by full name', () => {
  expect(g('Google UK English Male')).toBe('male');
  expect(g('Google UK English Female')).toBe('female');
  expect(g('Google US English')).toBe('female');
  expect(g('Google русский')).toBe('female');
  expect(g('Google Deutsch')).toBeNull();
});

test('voiceGender: Edge Microsoft voices, online, multilingual and Windows', () => {
  expect(g('Microsoft Dmitry Online (Natural) - Russian (Russia)')).toBe('male');
  expect(g('Microsoft Svetlana Online (Natural) - Russian (Russia)')).toBe('female');
  expect(g('Microsoft AndrewMultilingual Online (Natural) - English (United States)')).toBe('male');
  expect(g('Microsoft Emma Online (Natural) - English (United States)')).toBe('female');
  expect(g('Microsoft Irina - Russian (Russia)')).toBe('female');
  expect(g('Microsoft David Desktop - English (United States)')).toBe('male');
});

test('voiceGender: Apple voices with or without a quality mark, unknown ones unlabeled', () => {
  expect(g('Yuri')).toBe('male');
  expect(g('Milena (Enhanced)')).toBe('female');
  expect(g('Daniel (English (United Kingdom))')).toBe('male');
  expect(g('Samantha')).toBe('female');
  expect(g('Русский Россия')).toBeNull();
  expect(g('')).toBeNull();
});
