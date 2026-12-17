import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title as ChartTitle,
  Tooltip as ChartTooltip,
  Legend,
} from 'chart.js';
import { barGradient, chartTheme, glassColor } from './chartTheme';

ChartJS.register(CategoryScale, LinearScale, BarElement, ChartTitle, ChartTooltip, Legend);

interface BarChartProps {
  labels: string[];
  values: number[];
  title?: string;
  color?: string;
  horizontal?: boolean;
}

export function BarChart({ labels, values, title, color, horizontal }: BarChartProps) {
  const theme = chartTheme();
  const fill = glassColor(color);
  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: barGradient(fill, horizontal),
        hoverBackgroundColor: fill,
        borderRadius: 10,
        borderSkipped: false,
        maxBarThickness: 44,
        categoryPercentage: 0.72,
      },
    ],
  };

  const options = {
    indexAxis: horizontal ? 'y' as const : 'x' as const,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: title ? { display: true, text: title, color: theme.text, font: { ...theme.font, size: 13 } } : undefined,
      tooltip: { cornerRadius: 12, padding: 10, titleFont: theme.font, bodyFont: theme.font },
    },
    scales: {
      x: {
        border: { display: false },
        grid: { display: !!horizontal, color: theme.grid },
        ticks: { color: theme.text, font: theme.font },
      },
      y: {
        border: { display: false },
        grid: { display: !horizontal, color: theme.grid },
        ticks: { color: theme.text, font: theme.font },
      },
    },
  };

  return <Bar data={data} options={options} />;
}
