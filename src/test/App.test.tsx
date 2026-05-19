import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window.localStorage, 'getItem').mockReturnValue(null);
  });

  it('renders home page with title', () => {
    render(<App />);
    expect(screen.getByText('Magic Writer')).toBeInTheDocument();
  });

  it('shows the writing prompt', () => {
    render(<App />);
    expect(screen.getByText('What do you want to write?')).toBeInTheDocument();
  });

  it('has generate draft button', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: /start writing/i })).toBeInTheDocument();
  });

  it('has attach files button', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: /attach files/i })).toBeInTheDocument();
  });
});
