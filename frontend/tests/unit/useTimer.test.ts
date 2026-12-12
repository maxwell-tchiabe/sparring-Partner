import { act, renderHook } from '@testing-library/react';
import { useTimer } from '@/app/hooks/hook';

describe('useTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('counts while active, pauses, and resumes without accumulating paused time', () => {
    const { result, rerender } = renderHook(({ active }) => useTimer(active), {
      initialProps: { active: true },
    });

    act(() => jest.advanceTimersByTime(3000));
    expect(result.current.duration).toBe(3);

    rerender({ active: false });
    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.duration).toBe(3);

    rerender({ active: true });
    act(() => jest.advanceTimersByTime(1000));
    expect(result.current.duration).toBe(4);
  });

  it('resets the duration and clears the interval when unmounted', () => {
    const { result, unmount } = renderHook(() => useTimer(true));

    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.duration).toBe(2);

    act(() => result.current.reset());
    expect(result.current.duration).toBe(0);

    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('does not start an interval when inactive', () => {
    const { result } = renderHook(() => useTimer(false));

    act(() => jest.advanceTimersByTime(2000));

    expect(result.current.duration).toBe(0);
    expect(jest.getTimerCount()).toBe(0);
  });
});
