import { isDrawingSubject, primaryWrittenMax } from './primaryMaxima';

describe('primary drawing subject recognition', () => {
  test.each([
    'চিত্রাঙ্কন', 'চিত্রাংকন', 'চিত্রাংকণ', 'চিত্রাঙ্কণ', 'অংকন', 'অঙ্কন', 'drawing', 'Drawing',
  ])('recognises the spelling %s', (name) => {
    expect(isDrawingSubject(name)).toBe(true);
    expect(primaryWrittenMax(name)).toBe(50);
  });

  test('does not treat Bangla as drawing', () => {
    expect(isDrawingSubject('বাংলা')).toBe(false);
    expect(primaryWrittenMax('বাংলা')).toBe(100);
  });
});
