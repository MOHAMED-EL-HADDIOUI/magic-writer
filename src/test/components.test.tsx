import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '../components/ThemeProvider';
import { Button, Input, Card, Badge, EmptyState } from '../components/ui';
import React from 'react';

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <ThemeProvider>
      <BrowserRouter>
        {ui}
      </BrowserRouter>
    </ThemeProvider>
  );
};

describe('UI Components', () => {
  describe('Button', () => {
    it('renders with children', () => {
      renderWithProviders(<Button>Click me</Button>);
      expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument();
    });

    it('handles click events', () => {
      const handleClick = vi.fn();
      renderWithProviders(<Button onClick={handleClick}>Click me</Button>);
      screen.getByRole('button').click();
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('is disabled when loading', () => {
      renderWithProviders(<Button isLoading>Loading</Button>);
      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('renders different variants', () => {
      const { rerender } = renderWithProviders(<Button variant="primary">Primary</Button>);
      expect(screen.getByRole('button')).toBeInTheDocument();

      rerender(<Button variant="secondary">Secondary</Button>);
      expect(screen.getByRole('button')).toBeInTheDocument();

      rerender(<Button variant="danger">Danger</Button>);
      expect(screen.getByRole('button')).toBeInTheDocument();
    });
  });

  describe('Input', () => {
    it('renders with label', () => {
      renderWithProviders(<Input label="Email" />);
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    });

    it('handles value changes', () => {
      const handleChange = vi.fn();
      renderWithProviders(<Input onChange={handleChange} />);
      const input = screen.getByRole('textbox') as HTMLInputElement;
      fireEvent.change(input, { target: { value: 'test' } });
      expect(handleChange).toHaveBeenCalled();
    });

    it('displays error message', () => {
      renderWithProviders(<Input error="This field is required" />);
      expect(screen.getByText(/this field is required/i)).toBeInTheDocument();
    });

    it('displays hint text', () => {
      renderWithProviders(<Input hint="Enter your email address" />);
      expect(screen.getByText(/enter your email address/i)).toBeInTheDocument();
    });
  });

  describe('Card', () => {
    it('renders children', () => {
      renderWithProviders(<Card>Card content</Card>);
      expect(screen.getByText(/card content/i)).toBeInTheDocument();
    });

    it('renders different variants', () => {
      const { rerender } = renderWithProviders(<Card variant="default">Default</Card>);
      expect(screen.getByText(/default/i)).toBeInTheDocument();

      rerender(<Card variant="elevated">Elevated</Card>);
      expect(screen.getByText(/elevated/i)).toBeInTheDocument();

      rerender(<Card variant="outlined">Outlined</Card>);
      expect(screen.getByText(/outlined/i)).toBeInTheDocument();
    });
  });

  describe('Badge', () => {
    it('renders with children', () => {
      renderWithProviders(<Badge>New</Badge>);
      expect(screen.getByText(/new/i)).toBeInTheDocument();
    });

    it('renders different variants', () => {
      const { rerender } = renderWithProviders(<Badge variant="default">Default</Badge>);
      expect(screen.getByText(/default/i)).toBeInTheDocument();

      rerender(<Badge variant="success">Success</Badge>);
      expect(screen.getByText(/success/i)).toBeInTheDocument();

      rerender(<Badge variant="warning">Warning</Badge>);
      expect(screen.getByText(/warning/i)).toBeInTheDocument();

      rerender(<Badge variant="error">Error</Badge>);
      expect(screen.getByText(/error/i)).toBeInTheDocument();

      rerender(<Badge variant="info">Info</Badge>);
      expect(screen.getByText(/info/i)).toBeInTheDocument();
    });
  });

  describe('EmptyState', () => {
    it('renders title and description', () => {
      renderWithProviders(
        <EmptyState
          title="No documents"
          description="Create your first document to get started"
        />
      );
      expect(screen.getByText(/no documents/i)).toBeInTheDocument();
      expect(screen.getByText(/create your first document/i)).toBeInTheDocument();
    });

    it('renders action when provided', () => {
      renderWithProviders(
        <EmptyState
          title="No items"
          action={<button>Add Item</button>}
        />
      );
      expect(screen.getByRole('button', { name: /add item/i })).toBeInTheDocument();
    });
  });
});
