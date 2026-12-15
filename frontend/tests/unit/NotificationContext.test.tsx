import { fireEvent, render, screen } from '@testing-library/react';
import {
  NotificationProvider,
  useNotification,
} from '@/contexts/NotificationContext';

function NotificationTrigger() {
  const { showNotification } = useNotification();
  return (
    <button onClick={() => showNotification('success', 'Saved successfully')}>
      Show notification
    </button>
  );
}

describe('NotificationProvider', () => {
  it('displays and dismisses notifications requested by descendants', () => {
    const { container } = render(
      <NotificationProvider>
        <NotificationTrigger />
      </NotificationProvider>
    );

    expect(screen.queryByText('Saved successfully')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show notification' }));
    expect(screen.getByText('Saved successfully')).toBeInTheDocument();
    expect(container.querySelector('.bg-green-50')).toBeInTheDocument();

    fireEvent.click(container.querySelector('.fixed button')!);
    expect(screen.queryByText('Saved successfully')).not.toBeInTheDocument();
  });

  it('throws when useNotification is called outside its provider', () => {
    function InvalidConsumer() {
      useNotification();
      return null;
    }

    expect(() => render(<InvalidConsumer />)).toThrow(
      'useNotification must be used within a NotificationProvider'
    );
  });
});
