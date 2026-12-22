import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import StarRating from '../components/StarRating';
import LikeButton from '../components/LikeButton';

describe('StarRating', () => {
  it('renderiza en modo readonly con role="img" y etiqueta accesible formateada', () => {
    render(<StarRating value={2.5} readonly />);

    const ratingImg = screen.getByRole('img', { name: 'Valoración: 2.5 de 3 estrellas' });
    expect(ratingImg).toBeInTheDocument();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  it('permite seleccionar estrellas por clic y navegar con teclado WAI-ARIA', () => {
    const onChange = vi.fn();
    render(<StarRating value={2} onChange={onChange} />);

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(radios[1]).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(radios[2]);
    expect(onChange).toHaveBeenCalledWith(3);

    const group = screen.getByRole('radiogroup', { name: /Calificación de 1 a 3 estrellas/i });
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith(1);

    fireEvent.keyDown(group, { key: 'End' });
    expect(onChange).toHaveBeenCalledWith(3);

    fireEvent.keyDown(group, { key: 'Home' });
    expect(onChange).toHaveBeenCalledWith(1);
  });
});

describe('LikeButton', () => {
  it('refleja aria-pressed, contador y aplica cooldown contra doble clic rápido', () => {
    vi.useFakeTimers();
    const onClick = vi.fn();

    render(<LikeButton liked={false} count={12} onClick={onClick} />);

    const button = screen.getByRole('button', { name: 'Dar me gusta' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('12')).toBeInTheDocument();

    // Primer clic dispara onClick; segundo clic dentro de 400 ms se ignora
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    // Tras finalizar el cooldown de 400 ms vuelve a permitir interacción
    act(() => {
      vi.advanceTimersByTime(450);
    });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);

    vi.useRealTimers();
  });

  it('expone estado deshabilitado y etiqueta de quitar me gusta cuando liked=true', () => {
    render(<LikeButton liked count={5} disabled />);

    const button = screen.getByRole('button', { name: 'Quitar me gusta' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });
});
