import React from 'react';
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip, CartesianGrid } from 'recharts';

export default function TrendChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 15, bottom: 0, left: -20 }}>
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1ca88c" stopOpacity={0.25} />
            <stop offset="100%" stopColor="#1ca88c" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#edf1f5" strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#8b98a8', fontSize: 11 }} />
        <Tooltip />
        <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="#119b80" strokeWidth={3} fill="url(#areaFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
