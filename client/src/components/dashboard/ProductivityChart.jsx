import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from 'recharts';
import { useChartColors } from '../../utils/themeColors';

const ProductivityChart = ({ data }) => {
    const c = useChartColors();

    if (!data || data.length === 0) {
        return (
            <div className="h-64 flex items-center justify-center text-text-muted">
                No data available
            </div>
        );
    }

    return (
        <div className="h-64" role="img" aria-label="Tasks due and completed per day over the last 7 days">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={data}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                    <defs>
                        <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={c.completed} stopOpacity={0.25} />
                            <stop offset="95%" stopColor={c.completed} stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
                    <XAxis
                        dataKey="day"
                        tick={{ fill: c.axis, fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        tick={{ fill: c.axis, fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: c.surface,
                            border: `1px solid ${c.border}`,
                            borderRadius: '12px',
                            color: c.text,
                        }}
                        labelStyle={{ color: c.text, fontWeight: 600 }}
                        itemStyle={{ color: c.text }}
                        cursor={{ stroke: c.axis, strokeDasharray: '3 3' }}
                    />
                    <Legend
                        verticalAlign="top"
                        align="right"
                        height={28}
                        iconType="plainline"
                        wrapperStyle={{ fontSize: 12 }}
                        formatter={(value) => <span style={{ color: c.text }}>{value}</span>}
                    />
                    {/* Due: dashed line (secondary cue besides colour); Completed: solid with soft fill */}
                    <Area
                        type="monotone"
                        dataKey="total"
                        name="Due"
                        stroke={c.due}
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        fill="none"
                        dot={false}
                        activeDot={{ r: 4, stroke: c.surface, strokeWidth: 2 }}
                    />
                    <Area
                        type="monotone"
                        dataKey="completed"
                        name="Completed"
                        stroke={c.completed}
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorCompleted)"
                        dot={false}
                        activeDot={{ r: 4, stroke: c.surface, strokeWidth: 2 }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};

export default ProductivityChart;
