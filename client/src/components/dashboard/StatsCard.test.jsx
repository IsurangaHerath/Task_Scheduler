import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { CheckCircle2 } from 'lucide-react';
import StatsCard from './StatsCard';

describe('StatsCard', () => {
    it('renders title, value and trend', () => {
        render(<StatsCard title="Completed" value={12} icon={CheckCircle2} color="bg-green-500" trend="+3 today" />);
        expect(screen.getByText('Completed')).toBeInTheDocument();
        expect(screen.getByText('12')).toBeInTheDocument();
        expect(screen.getByText('+3 today')).toBeInTheDocument();
    });
});
