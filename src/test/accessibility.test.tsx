import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import App from '../App';
import { ThemeProvider } from '../components/ThemeProvider';
import { Settings } from '../pages/Settings';
import { Assistant } from '../components/Assistant';
import { SearchModal } from '../components/SearchModal';
import { TemplatesModal } from '../components/TemplatesModal';
import { ShareModal } from '../components/ShareModal';
import { KeyboardShortcutsModal } from '../components/KeyboardShortcuts';
import { OnboardingTour } from '../components/OnboardingTour';
import { ConfirmDialog } from '../components/ConfirmDialog';

function renderWithRouter(ui: ReactElement) {
  return render(<BrowserRouter>{ui}</BrowserRouter>);
}

function renderWithThemeAndRouter(ui: ReactElement) {
  return render(
    <ThemeProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </ThemeProvider>,
  );
}

async function settleUi(cycles = 3): Promise<void> {
  for (let i = 0; i < cycles; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

describe('Accessibility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(async () => {
    await settleUi(2);
  });

  it('App home has no basic accessibility violations', async () => {
    localStorage.setItem('onboarding-completed', 'true');
    const { container } = render(<App />);
    await settleUi(5);
    await screen.findByRole('button', { name: /open ai assistant/i });
    await settleUi(2);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Settings page has no basic accessibility violations', async () => {
    const { container } = renderWithThemeAndRouter(<Settings />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Assistant dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(<Assistant documentText="Sample content" />);
    await screen.findByRole('button', { name: /open ai assistant/i });
    fireEvent.click(screen.getByRole('button', { name: /open ai assistant/i }));
    await settleUi();

    const dialog = await screen.findByRole('dialog', { name: /ai assistant/i });
    expect(dialog).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Search dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(<SearchModal isOpen onClose={() => {}} />);
    expect(await screen.findByRole('dialog', { name: /search documents/i })).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Templates dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(
      <TemplatesModal isOpen onClose={() => {}} onSelect={() => {}} />,
    );
    expect(await screen.findByRole('dialog', { name: /choose a template/i })).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Share dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(
      <ShareModal isOpen onClose={() => {}} title="Sample title" content="<p>Hello</p>" />,
    );
    expect(await screen.findByRole('dialog', { name: /share document/i })).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Keyboard shortcuts dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(<KeyboardShortcutsModal isOpen onClose={() => {}} />);
    expect(await screen.findByRole('dialog', { name: /keyboard shortcuts/i })).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Onboarding tour dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(<OnboardingTour isOpen onClose={() => {}} />);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Confirm dialog has no basic accessibility violations when open', async () => {
    const { container } = renderWithRouter(
      <ConfirmDialog
        isOpen
        title="Delete document"
        description="This action cannot be undone."
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(await screen.findByRole('dialog', { name: /delete document/i })).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
