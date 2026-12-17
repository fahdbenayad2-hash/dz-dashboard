import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { chartTheme, glassColor } from './chartTheme';

ChartJS.register(ArcElement, Tooltip, Legend);

interface DonutChartProps {
  labels: string[];
  values: number[];
  colors?: string[];
  title?: string;
}

export function DonutChart({ labels, values, colors, title }: DonutChartProps) {
  const theme = chartTheme();
  const defaultColors = ['#34d399', '#f87171', '#f5b54a', '#a78bfa'];
  const palette = (colors || defaultColors).map(color => glassColor(color));

  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: palette,
        borderWidth: 0,
        spacing: 3,
        borderRadius: 8,
        hoverOffset: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          padding: 16,
          usePointStyle: true,
          pointStyle: 'circle' as const,
          boxWidth: 8,
          boxHeight: 8,
          font: { ...theme.font, size: 12 },
          color: theme.text,
        },
      },
      title: title ? {
        display: true,
        text: title,
        color: theme.text,
        font: { ...theme.font, size: 13 },
      } : undefined,
    },
  };

  return <Doughnut data={data} options={options} />;
}
