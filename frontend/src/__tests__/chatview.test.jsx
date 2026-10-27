import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import ChatView from '../components/ChatView';

const apiMocks = vi.hoisted(() => ({
  askQuestion: vi.fn(),
}));

vi.mock('../services/api', () => apiMocks);

vi.mock('../components/Markdown', async () => {
  const React = await import('react');
  return {
    default: function MarkdownMock({ children }) {
      return React.createElement('div', { className: 'md-mock' }, children);
    },
  };
});

vi.mock('../lib/gsapSetup', async () => {
  const { useEffect } = await import('react');
  return {
    gsap: { matchMedia: () => ({ add: () => {}, revert: () => {} }) },
    useGSAP: (cb) => {
      // oxlint-disable-next-line react-hooks/exhaustive-deps
      useEffect(() => cb(), []);
    },
  };
});

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function submitQuestion(text) {
  const textarea = screen.getByLabelText('Ask a question');
  fireEvent.change(textarea, { target: { value: text } });
  fireEvent.keyDown(textarea, { key: 'Enter', isComposing: false });
}

function setClipboard(writeText) {
  Object.defineProperty(window.navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
}

beforeEach(() => {
  apiMocks.askQuestion.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('ChatView cross-repo safety', () => {
  it('drops an in-flight answer for repo A when the repo prop changes to B', async () => {
    const d = deferred();
    apiMocks.askQuestion.mockReturnValue(d.promise);
    const { rerender } = render(<ChatView activeRepo="A" />);

    submitQuestion('How does A work?');
    expect(apiMocks.askQuestion).toHaveBeenCalledTimes(1);

    rerender(<ChatView activeRepo="B" />);
    await act(async () => {
      d.resolve({ answer: 'ANSWER FOR A', citations: [] });
    });

    expect(screen.queryByText(/ANSWER FOR A/)).toBeNull();
  });

  it('unmounts cleanly on repo switch remount (no A answer under B)', async () => {
    const d = deferred();
    apiMocks.askQuestion.mockReturnValue(d.promise);
    const view = render(<ChatView activeRepo="A" />);

    submitQuestion('How does A work?');
    expect(apiMocks.askQuestion).toHaveBeenCalledTimes(1);

    view.unmount();
    render(<ChatView activeRepo="B" />);

    await act(async () => {
      d.resolve({ answer: 'ANSWER FOR A', citations: [] });
    });

    expect(screen.queryByText(/ANSWER FOR A/)).toBeNull();
    expect(screen.queryByText('How does A work?')).toBeNull();
    expect(screen.getByText('Start with a question')).toBeInTheDocument();
  });

  it('cancels a running request and shows Cancelled instead of an error', async () => {
    const d = deferred();
    apiMocks.askQuestion.mockReturnValue(d.promise);
    render(<ChatView activeRepo="A" />);

    submitQuestion('Slow question');
    expect(apiMocks.askQuestion).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Cancelled.')).toBeInTheDocument();
    expect(document.querySelector('.msg-bubble.error')).toBeNull();

    await act(async () => {
      d.resolve({ answer: 'LATE ANSWER', citations: [] });
    });
    expect(screen.queryByText(/LATE ANSWER/)).toBeNull();

    const signal = apiMocks.askQuestion.mock.calls[0][2];
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal.aborted).toBe(true);
  });
});

describe('ChatView input handling', () => {
  it('does not submit while an IME composition is active', () => {
    apiMocks.askQuestion.mockResolvedValue({ answer: 'x', citations: [] });
    render(<ChatView activeRepo="A" />);

    const textarea = screen.getByLabelText('Ask a question');
    fireEvent.change(textarea, { target: { value: 'pending henkan' } });
    fireEvent.keyDown(textarea, { key: 'Enter', isComposing: true });
    expect(apiMocks.askQuestion).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: 'Enter', isComposing: false });
    expect(apiMocks.askQuestion).toHaveBeenCalledTimes(1);
  });
});

describe('ChatView copy feedback', () => {
  it('shows Copied on success', async () => {
    setClipboard(vi.fn().mockResolvedValue());
    apiMocks.askQuestion.mockResolvedValue({ answer: 'Final answer', citations: [] });
    render(<ChatView activeRepo="A" />);

    submitQuestion('Q');
    expect(await screen.findByText('Final answer')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('shows Copy failed on rejection', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    apiMocks.askQuestion.mockResolvedValue({ answer: 'Final answer', citations: [] });
    render(<ChatView activeRepo="A" />);

    submitQuestion('Q');
    expect(await screen.findByText('Final answer')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByText('Copy failed')).toBeInTheDocument();
  });
});
