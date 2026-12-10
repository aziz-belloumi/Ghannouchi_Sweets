import { TndPipe } from './tnd.pipe';

describe('TndPipe', () => {
  const pipe = new TndPipe();
  // Intl may use narrow no-break spaces as group separators; normalise for the assertions.
  const plain = (s: string) => s.replace(/[  ]/g, ' ');

  it('shows millimes (three decimals) by default', () => {
    expect(plain(pipe.transform(2.5))).toBe('2,500 DT');
  });

  it('drops decimals in compact mode', () => {
    expect(plain(pipe.transform(1234.5, 'compact'))).toBe('1 235 DT');
  });

  it('renders a dash for missing values', () => {
    expect(pipe.transform(null)).toBe('—');
  });
});
