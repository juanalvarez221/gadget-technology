export interface DashboardMetric {
  label: string;
  value: string | number;
  description: string;
  trend?: string;
}
