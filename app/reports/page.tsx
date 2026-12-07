import ReportsClient from '@/components/ReportsClient';
import { currentPeriod } from '@/lib/dates';

// Період за замовчуванням має рахуватися на кожен запит, а не на білді.
export const dynamic = 'force-dynamic';

export default function ReportsPage() {
  const { from, to } = currentPeriod();
  return <ReportsClient from={from} to={to} />;
}
