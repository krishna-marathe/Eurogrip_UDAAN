import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../i18n';
import { DemoBanner } from '../components/StateViews';

describe('DemoBanner', () => {
  it('renders the synthetic demo prototype disclaimer', () => {
    render(<DemoBanner />);
    expect(screen.getByRole('status')).toHaveTextContent('COMPETITION PREVIEW');
  });
});
