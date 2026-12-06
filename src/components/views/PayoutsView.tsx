import { Download } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { PayoutStatusLabel } from '../StatusText';
import { downloadCsv, formatCurrency, formatShortDate } from '../../lib/utils';
import type { CurrencyCode, Payout } from '../../types/database';

interface PayoutsViewProps {
  payouts: Payout[];
  currency: CurrencyCode;
}

export function PayoutsView({ payouts, currency }: PayoutsViewProps) {
  const scheduledTotal = payouts
    .filter((p) => p.status === 'scheduled' || p.status === 'processing')
    .reduce((sum, p) => sum + p.net_payout, 0);

  const settledTotal = payouts
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.net_payout, 0);

  const totalFees = payouts.reduce((sum, p) => sum + p.platform_fee, 0);

  const handleExport = () => {
    downloadCsv(
      `zaplocal-payouts-${new Date().toISOString().slice(0, 10)}.csv`,
      payouts.map((p) => ({
        reference_code: p.reference_code,
        period_start: p.period_start,
        period_end: p.period_end,
        gross_sales: p.gross_sales,
        platform_fee: p.platform_fee,
        net_payout: p.net_payout,
        status: p.status,
        paid_at: p.paid_at,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Payouts &amp; Settlements
          </h1>
          <p className="text-sm text-slate-500">
            Weekly merchant settlements after the standard 8% ZapLocal delivery &amp; platform fee.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={payouts.length === 0}>
          <Download className="h-4 w-4" />
          Download Statement CSV
        </Button>
      </div>

      {/* 3-Column Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming Settlement</p>
          <p className="mt-2 font-display text-2xl font-bold text-violet-800 tabular-nums">
            {formatCurrency(scheduledTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Transfers automatically every Monday</p>
        </div>

        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Settled (Last 30 Days)</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(settledTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Deposited to verified merchant bank account</p>
        </div>

        <div className="rounded-xl border border-[#E4E6EF] bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Platform &amp; Dispatch Fees</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(totalFees, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Includes card processing &amp; rider coverage</p>
        </div>
      </div>

      {/* Ledger Table */}
      <Card>
        <CardHeader className="border-b border-[#E4E6EF]">
          <CardTitle>Settlement History</CardTitle>
          <CardDescription>Itemized weekly payouts reconciled against completed orders.</CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          {payouts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No settlement statements generated yet. Completed orders appear in your first weekly payout cycle.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E6EF] bg-[#F8F9FC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">Reference</th>
                    <th className="py-3 px-4 whitespace-nowrap">Billing Period</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">Gross Sales</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">Platform Fee</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">Net Payout</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">Settled Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EF] text-sm">
                  {payouts.map((payout) => (
                    <tr key={payout.id} className="hover:bg-[#F8F9FC] transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {payout.reference_code}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatShortDate(payout.period_start)} – {formatShortDate(payout.period_end)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-700 whitespace-nowrap tabular-nums">
                        {formatCurrency(payout.gross_sales, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-500 whitespace-nowrap tabular-nums">
                        -{formatCurrency(payout.platform_fee, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatCurrency(payout.net_payout, currency)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PayoutStatusLabel status={payout.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {payout.paid_at ? formatShortDate(payout.paid_at) : 'Pending Monday'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
