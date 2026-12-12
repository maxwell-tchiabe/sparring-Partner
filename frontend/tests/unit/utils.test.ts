import {
  calculateProgress,
  cn,
  debounce,
  formatDate,
  formatTime,
  generateId,
  truncateText,
} from '@/lib/utils';

describe('shared utilities', () => {
  it('combines conditional classes and resolves conflicting Tailwind classes', () => {
    expect(cn('px-2', false && 'hidden', 'px-4', ['text-sm'])).toBe(
      'px-4 text-sm'
    );
  });

  it('formats valid dates and identifies invalid dates', () => {
    expect(formatDate(new Date('2024-01-15T12:00:00.000Z'))).toContain('2024');
    expect(formatDate('2024-01-15T12:00:00.000Z')).toMatch(/15/);
    expect(formatDate('not a date')).toBe('N/A');
    expect(formatDate(new Date('invalid'))).toBe('N/A');
  });

  it('formats valid times and rejects invalid timestamps', () => {
    expect(formatTime(new Date('2024-01-02T03:04:00.000Z'))).toMatch(
      /\d{2}:\d{2}/
    );
    expect(() => formatTime('not a date')).toThrow('Invalid date: not a date');
  });

  it('truncates only text longer than the requested length', () => {
    expect(truncateText('short', 5)).toBe('short');
    expect(truncateText('truncate me', 8)).toBe('truncate...');
  });

  it('generates a short base-36 identifier', () => {
    expect(generateId()).toMatch(/^[a-z0-9]{1,7}$/);
  });

  it('debounces repeated calls and keeps the latest arguments', () => {
    jest.useFakeTimers();
    const callback = jest.fn();
    const debounced = debounce(callback, 250);

    debounced('first');
    jest.advanceTimersByTime(200);
    debounced('latest', 2);
    jest.advanceTimersByTime(249);
    expect(callback).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith('latest', 2);
    jest.useRealTimers();
  });

  it('calculates rounded progress and returns zero for an empty total', () => {
    expect(calculateProgress(1, 3)).toBe(33);
    expect(calculateProgress(0, 0)).toBe(0);
  });
});
