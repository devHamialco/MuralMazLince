import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReportModal from '../components/ReportModal';

describe('ReportModal', () => {
  it('no renderiza nada cuando isOpen es false', () => {
    const { container } = render(
      <ReportModal isOpen={false} onClose={vi.fn()} onSubmit={vi.fn()} announcementId={10} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('muestra aviso de reporte ya registrado cuando alreadyReported es true', () => {
    const onClose = vi.fn();
    render(
      <ReportModal
        isOpen
        onClose={onClose}
        onSubmit={vi.fn()}
        announcementId={10}
        alreadyReported
      />,
    );

    expect(screen.getByText('Reporte registrado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('envía el valor SQL false_info al seleccionar Información falsa o engañosa', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockResolvedValueOnce(undefined);

    render(
      <ReportModal
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        announcementId={25}
      />,
    );

    const confirmBtn = screen.getByRole('button', { name: 'Confirmar reporte' });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByLabelText('Información falsa o engañosa'));
    expect(confirmBtn).toBeEnabled();

    await user.click(confirmBtn);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(25, 'false_info');
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('muestra alerta accesible si onSubmit falla y cierra al presionar Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('Fallo de red'));

    render(
      <ReportModal
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        announcementId={33}
      />,
    );

    await user.click(screen.getByLabelText('Spam o contenido duplicado'));
    await user.click(screen.getByRole('button', { name: 'Confirmar reporte' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Fallo de red');
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
