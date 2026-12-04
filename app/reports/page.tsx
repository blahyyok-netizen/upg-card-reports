import ReportsClient from '@/components/ReportsClient';
import { currentPeriod } from '@/lib/dates';

export default function ReportsPage() {
  const { from, to } = currentPeriod();
  return <ReportsClient from={from} to={to} />;
}
