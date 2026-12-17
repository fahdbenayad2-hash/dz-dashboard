import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title as ChartTitle,
  Tooltip as ChartTooltip,
  Legend,
  Filler,
} from 'chart.js';
import { areaGradient, chartTheme, glassColor } from './chartTheme';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ChartTitle, ChartTooltip, Legend, Filler);

interface LineChartProps {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    color?: string;
    borderDash?: number[];
  }[];
  title?: string;
}

export function LineChart({ labels, datasets, title }: LineChartProps) {
  const theme = chartTheme();
  const chartData = {
    labels,
    datasets: datasets.map((ds, i) => {
      const color = glassColor(ds.color, i === 0 ? '#34d399' : '#8b7cf6');
      return {
        label: ds.label,
        data: ds.data,
        borderColor: color,
        backgroundColor: areaGradient(color),
        fill: true,
        tension: 0.42,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: color,
        pointHoverBorderColor: theme.surface,
        pointHoverBorderWidth: 2,
        borderWidth: 2.5,
        borderDash: ds.borderDash,
      };
    }),
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: 'index' as const },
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
      tooltip: { cornerRadius: 12, padding: 10, titleFont: theme.font, bodyFont: theme.font },
    },
    scales: {
      x: {
        border: { display: false },
        grid: { display: false },
        ticks: { color: theme.text, font: theme.font },
      },
      y: {
        border: { display: false },
        grid: { color: theme.grid },
        ticks: { color: theme.text, font: theme.font },
      },
    },
  };

  return <Line data={chartData} options={options} />;
}
