import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  Notification,
  type NotificationType,
} from '@/components/common/Notification';

describe('Notification', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['success', 'bg-green-50', 'text-green-800'],
    ['error', 'bg-red-50', 'text-red-800'],
    ['warning', 'bg-yellow-50', 'text-yellow-800'],
    ['info', 'bg-blue-50', 'text-blue-800'],
  ] as const)(
    'renders the %s notification style',
    (type: NotificationType, backgroundClass, textClass) => {
      const { container } = render(
        <Notification
          show
          type={type}
          message={`${type} message`}
          onClose={jest.fn()}
          duration={0}
        />
      );

      expect(screen.getByText(`${type} message`)).toHaveClass(textClass);
      expect(
        container.querySelector(`.${backgroundClass}`)
      ).toBeInTheDocument();
    }
  );

  it('renders nothing when hidden', () => {
    const { container } = render(
      <Notification
        show={false}
        type="info"
        message="Hidden"
        onClose={jest.fn()}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('dismisses by button or after the configured duration', () => {
    const onClose = jest.fn();
    const { container, rerender } = render(
      <Notification
        show
        type="info"
        message="Dismiss me"
        onClose={onClose}
        duration={0}
      />
    );

    fireEvent.click(container.querySelector('button')!);
    expect(onClose).toHaveBeenCalledTimes(1);

    jest.useFakeTimers();
    rerender(
      <Notification show type="info" message="Dismiss me" onClose={onClose} />
    );
    act(() => jest.advanceTimersByTime(3000));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
