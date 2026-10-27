import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import ReviewView from '../components/ReviewView';

const apiMocks = vi.hoisted(() => ({
  requestReview: vi.fn(),
}));

vi.mock('../services/api', () => apiMocks);

vi.mock('../components/ReviewTimeline', async () => {
  const React = await import('react');
  return {
    default: function ReviewTimelineMock({ result }) {
      return React.createElement('div', {
        'data-testid': 'timeline-mock',
        'data-verdict': result.verdict,
      }, 'timeline rendered');
    },
  };
});

vi.mock('../lib/gsapSetup', async () => {
  const { useEffect } = await import('react');
  const gsapMock = {
    matchMedia: () => ({ add: () => {}, revert: () => {} }),
    timeline: () => ({ from: () => ({ from: () => {} }) }),
  };
  return {
    gsap: gsapMock,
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

function runReview() {
  const textarea = screen.getByLabelText('Change description or diff summary');
  fireEvent.change(textarea, { target: { value: 'Cache embeddings in memory.' } });
  fireEvent.click(screen.getByRole('button', { name: /Run review/ }));
}

const RESULT = {
  verdict: 'APPROVED',
  summary: 'Safe with minor notes.',
  agents: [
    { role: 'Security', round1: { status: 'ok' }, round2: { status: 'ok' } },
    { role: 'Performance', round1: { status: 'ok' }, round2: { status: 'ok' } },
    { role: 'Architecture', round1: { status: 'ok' }, round2: { status: 'ok' } },
  ],
};

beforeEach(() => {
  apiMocks.requestReview.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('ReviewView results', () => {
  it('displays the verdict from the mocked API and announces it via role=status', async () => {
    apiMocks.requestReview.mockResolvedValue(RESULT);
    render(<ReviewView activeRepo="repo-x" />);

    runReview();
    expect(await screen.findByText('APPROVED')).toBeInTheDocument();

    const statusRegions = screen.getAllByRole('status');
    const verdictRegion = statusRegions.find((el) => el.textContent.includes('APPROVED'));
    expect(verdictRegion).toBeDefined();
    expect(verdictRegion).toHaveTextContent('Council verdict');
    expect(screen.getByTestId('timeline-mock')).toBeInTheDocument();
  });

  it('announces progress while reviewing via an aria-live status region', async () => {
    const d = deferred();
    apiMocks.requestReview.mockReturnValue(d.promise);
    render(<ReviewView activeRepo="repo-x" />);

    runReview();
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(
      'Security, Performance and Architecture agents are reviewing this change',
    );

    await act(async () => {
      d.resolve(RESULT);
    });
    expect(await screen.findByText('APPROVED')).toBeInTheDocument();
  });

  it('drops a result when the repo changes while the review is in flight', async () => {
    const d = deferred();
    apiMocks.requestReview.mockReturnValue(d.promise);
    const { rerender } = render(<ReviewView activeRepo="A" />);

    runReview();
    expect(apiMocks.requestReview).toHaveBeenCalledWith(
      'Cache embeddings in memory.',
      'A',
      expect.any(AbortSignal),
    );

    rerender(<ReviewView activeRepo="B" />);
    await act(async () => {
      d.resolve(RESULT);
    });
    expect(screen.queryByText('APPROVED')).toBeNull();
  });

  it('cancels a running review and shows a cancelled status, not an error', async () => {
    const d = deferred();
    apiMocks.requestReview.mockReturnValue(d.promise);
    render(<ReviewView activeRepo="A" />);

    runReview();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Review cancelled.');
    expect(screen.queryByRole('alert')).toBeNull();

    await act(async () => {
      d.resolve(RESULT);
    });
    expect(screen.queryByText('APPROVED')).toBeNull();
    expect(apiMocks.requestReview.mock.calls[0][2].aborted).toBe(true);
  });

  it('shows an error alert when the review request fails', async () => {
    apiMocks.requestReview.mockRejectedValue(new Error('Council unavailable'));
    render(<ReviewView activeRepo="A" />);

    runReview();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Council unavailable');
  });
});

describe('ReviewTimeline confidence scores', () => {
  it('renders confidence score bar and label when confidence is present', async () => {
    const { default: ReviewTimeline } = await vi.importActual('../components/ReviewTimeline');
    const resultWithConfidence = {
      verdict: 'APPROVED',
      summary: 'All checks passed',
      agents: [
        {
          role: 'Security',
          round1: { status: 'ok', opinion: 'Clean code', confidence: 92 },
          round2: { status: 'ok', opinion: 'Clean code', confidence: 95 },
        },
        {
          role: 'Performance',
          confidence: 88,
          status: 'ok',
          opinion: 'Fast execution',
        },
      ],
    };

    render(<ReviewTimeline result={resultWithConfidence} />);

    expect(screen.getByText('92%')).toBeInTheDocument();
    expect(screen.getByText('95%')).toBeInTheDocument();
    expect(screen.getAllByText('88%')).toHaveLength(2);

    const bars = document.querySelectorAll('.confidence-bar');
    expect(bars.length).toBe(4);
    expect(bars[0]).toHaveStyle({ width: '92%' });
    expect(bars[1]).toHaveStyle({ width: '95%' });

    const wraps = document.querySelectorAll('.confidence-bar-wrap');
    expect(wraps[0]).toHaveAttribute('title', 'Confidence: 92%');
  });

  it('omits confidence score bar when confidence is not provided', async () => {
    const { default: ReviewTimeline } = await vi.importActual('../components/ReviewTimeline');
    const resultWithoutConfidence = {
      verdict: 'APPROVED',
      summary: 'All checks passed',
      agents: [
        {
          role: 'Architecture',
          round1: { status: 'ok', opinion: 'Clean structure' },
          round2: { status: 'ok', opinion: 'Clean structure' },
        },
      ],
    };

    const { container } = render(<ReviewTimeline result={resultWithoutConfidence} />);
    expect(container.querySelector('.confidence-bar-wrap')).toBeNull();
  });

  it('clamps confidence values between 0% and 100%', async () => {
    const { default: ReviewTimeline } = await vi.importActual('../components/ReviewTimeline');
    const resultClamped = {
      verdict: 'APPROVED',
      summary: 'All checks passed',
      agents: [
        {
          role: 'Security',
          round1: { status: 'ok', opinion: 'Sub-zero test', confidence: -20 },
          round2: { status: 'ok', opinion: 'Over-hundred test', confidence: 150 },
        },
      ],
    };

    render(<ReviewTimeline result={resultClamped} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();

    const bars = document.querySelectorAll('.confidence-bar');
    expect(bars[0]).toHaveStyle({ width: '0%' });
    expect(bars[1]).toHaveStyle({ width: '100%' });
  });
});
