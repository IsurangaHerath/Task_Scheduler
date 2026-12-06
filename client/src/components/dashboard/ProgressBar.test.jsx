import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import ProgressBar from './ProgressBar';

describe('ProgressBar', () => {
    it('shows the rounded completion percentage', () => {
        render(<ProgressBar completed={1} total={3} />);
        expect(screen.getByText('33%')).toBeInTheDocument();
    });

    it('shows 0% when there are no tasks', () => {
        render(<ProgressBar completed={0} total={0} />);
        expect(screen.getByText('0%')).toBeInTheDocument();
    });

    it('can hide the percentage label', () => {
        render(<ProgressBar completed={2} total={4} showPercentage={false} />);
        expect(screen.queryByText('50%')).not.toBeInTheDocument();
    });
});
