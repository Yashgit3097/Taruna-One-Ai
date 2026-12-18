import React, { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatMoney } from '../../quotations/utils/quotationFormatters.js';
import {
  HorizontalBarList,
  MetricDeltaBadge,
  TrendLineChart,
} from '../components/AnalyticsCharts.jsx';
import { CustomReportBuilder } from '../components/CustomReportBuilder.jsx';
import {
  useCrmOverviewAnalytics,
  useCustomerAnalytics,
  useEmployeePerformance,
  useFollowUpAnalytics,
  useIndustryAnalytics,
  useLeadAnalytics,
  useQuotationAnalytics,
} from '../hooks/useAnalytics.js';
import { analyticsService } from '../services/analyticsService.js';

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7_days', label: 'Last 7 days' },
  { value: 'last_30_days', label: 'Last 30 days' },
  { value: 'last_90_days', label: 'Last 90 days' },
  { value: 'this_month', label: 'This month' },
  { value: 'previous_month', label: 'Previous month' },
  { value: 'this_quarter', label: 'This quarter' },
  { value: 'this_year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'leads', label: 'Lead Analytics' },
  { key: 'customers', label: 'Customers' },
  { key: 'followups', label: 'Follow-ups' },
  { key: 'quotations', label: 'Quotations' },
  { key: 'employees', label: 'Team Performance' },
  { key: 'industry', label: 'Industry Insights' },
  { key: 'custom', label: 'Custom Reports' },
];

export function AnalyticsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext() || {};
  const permissions = workspace?.membership?.permissions || [];
  const canExport = permissions.includes('analytics.export');
  const canManage = permissions.includes('analytics.manage');

  const [tab, setTab] = useState('overview');
  const [period, setPeriod] = useState('last_30_days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [granularity, setGranularity] = useState('day');

  const queryParams = {
    period,
    ...(period === 'custom' && startDate && endDate ? { startDate, endDate } : {}),
    granularity,
  };
  const customReady = period !== 'custom' || (Boolean(startDate) && Boolean(endDate));

  const overviewQ = useCrmOverviewAnalytics(workspaceId, queryParams, customReady && tab === 'overview');
  const leadsQ = useLeadAnalytics(workspaceId, queryParams, customReady && tab === 'leads');
  const customersQ = useCustomerAnalytics(workspaceId, queryParams, customReady && tab === 'customers');
  const followUpsQ = useFollowUpAnalytics(workspaceId, queryParams, customReady && tab === 'followups');
  const quotesQ = useQuotationAnalytics(workspaceId, queryParams, customReady && tab === 'quotations');
  const empQ = useEmployeePerformance(workspaceId, queryParams, customReady && tab === 'employees');
  const indQ = useIndustryAnalytics(workspaceId, tab === 'industry');

  const handleExport = async (type) => {
    const blob = await analyticsService.exportCsv(workspaceId, { type, ...queryParams });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taruna-${type}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">CRM Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pipeline performance, customer engagement, follow-up effectiveness, and quotation insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          {period === 'custom' && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </>
          )}

          {canExport && ['leads', 'quotations', 'employees'].includes(tab) && (
            <Button size="sm" variant="secondary" onClick={() => handleExport(tab)}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === t.key
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' &&
        (overviewQ.isLoading ? (
          <Spinner />
        ) : (
          overviewQ.data && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4 space-y-1">
                <p className="text-xs text-slate-500">New Customers</p>
                <p className="text-2xl font-semibold text-slate-900">
                  {overviewQ.data.customers.newInPeriod.current}
                </p>
                <MetricDeltaBadge delta={overviewQ.data.customers.newInPeriod} />
                <p className="text-[11px] text-slate-400">Total: {overviewQ.data.customers.total}</p>
              </Card>
              <Card className="p-4 space-y-1">
                <p className="text-xs text-slate-500">New Leads</p>
                <p className="text-2xl font-semibold text-slate-900">
                  {overviewQ.data.leads.newInPeriod.current}
                </p>
                <MetricDeltaBadge delta={overviewQ.data.leads.newInPeriod} />
                <p className="text-[11px] text-slate-400">
                  Open: {overviewQ.data.leads.open} · Stale: {overviewQ.data.leads.staleCount}
                </p>
              </Card>
              <Card className="p-4 space-y-1">
                <p className="text-xs text-slate-500">Follow-ups Completed</p>
                <p className="text-2xl font-semibold text-slate-900">
                  {overviewQ.data.followUps.completedInPeriod.current}
                </p>
                <MetricDeltaBadge delta={overviewQ.data.followUps.completedInPeriod} />
                <p className="text-[11px] text-slate-400">
                  Overdue: {overviewQ.data.followUps.overdue}
                </p>
              </Card>
              <Card className="p-4 space-y-1">
                <p className="text-xs text-slate-500">Quotations Accepted</p>
                <p className="text-2xl font-semibold text-slate-900">
                  {overviewQ.data.quotations.acceptedInPeriod.current}
                </p>
                <MetricDeltaBadge delta={overviewQ.data.quotations.acceptedInPeriod} />
                <p className="text-[11px] text-slate-400">
                  Sent in period: {overviewQ.data.quotations.sentInPeriod}
                </p>
              </Card>
            </div>
          )
        ))}

      {/* Lead Analytics */}
      {tab === 'leads' &&
        (leadsQ.isLoading ? (
          <Spinner />
        ) : (
          leadsQ.data && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Overall Win Rate</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {leadsQ.data.conversions.overallWinRate !== null
                      ? `${leadsQ.data.conversions.overallWinRate}%`
                      : 'N/A'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {leadsQ.data.conversions.overallFormula}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Qualified+ Rate</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {leadsQ.data.conversions.leadToQualifiedRate !== null
                      ? `${leadsQ.data.conversions.leadToQualifiedRate}%`
                      : 'N/A'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Won: {leadsQ.data.conversions.wonCount} · Lost: {leadsQ.data.conversions.lostCount}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Lost Lead Value</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">
                    {formatMoney(leadsQ.data.lossAnalysis.lostValue, workspace?.currency || 'INR')}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {leadsQ.data.lossAnalysis.totalLost} lost leads
                  </p>
                </Card>
              </div>

              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Lead Acquisition Trend</h2>
                  <select
                    value={granularity}
                    onChange={(e) => setGranularity(e.target.value)}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  >
                    <option value="day">Daily</option>
                    <option value="week">Weekly</option>
                    <option value="month">Monthly</option>
                  </select>
                </div>
                <TrendLineChart points={leadsQ.data.acquisition.trend} />
              </Card>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card className="p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">Pipeline Stages</h2>
                  <HorizontalBarList
                    items={leadsQ.data.pipeline.stages.map((s) => ({
                      label: s.label,
                      value: s.count,
                      color: s.colour,
                    }))}
                  />
                </Card>
                <Card className="p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">Leads by Source</h2>
                  <HorizontalBarList
                    items={leadsQ.data.bySource.map((s) => ({
                      label: `${s.source} (${s.won} won)`,
                      value: s.total,
                    }))}
                  />
                </Card>
              </div>
            </div>
          )
        ))}

      {/* Customer Analytics */}
      {tab === 'customers' &&
        (customersQ.isLoading ? (
          <Spinner />
        ) : (
          customersQ.data && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Total Customers</p>
                  <p className="mt-1 text-2xl font-semibold">{customersQ.data.totals.totalCustomers}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Active in Period</p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-700">
                    {customersQ.data.totals.activeInPeriod}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Inactive in Period</p>
                  <p className="mt-1 text-2xl font-semibold text-amber-600">
                    {customersQ.data.totals.inactiveInPeriod}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Meaningful Interactions</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {customersQ.data.engagement.meaningfulInteractionsInPeriod}
                  </p>
                </Card>
              </div>
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Customer Growth</h2>
                <TrendLineChart points={customersQ.data.growthTrend} />
              </Card>
            </div>
          )
        ))}

      {/* Follow-up Analytics */}
      {tab === 'followups' &&
        (followUpsQ.isLoading ? (
          <Spinner />
        ) : (
          followUpsQ.data && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Completion Rate</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {followUpsQ.data.summary.completionRate !== null
                      ? `${followUpsQ.data.summary.completionRate}%`
                      : 'N/A'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">Excludes cancelled tasks</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Completed</p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-700">
                    {followUpsQ.data.summary.completedInPeriod}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Currently Overdue</p>
                  <p className="mt-1 text-2xl font-semibold text-red-600">
                    {followUpsQ.data.summary.currentOverdue}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Leads w/o Next Task</p>
                  <p className="mt-1 text-2xl font-semibold text-amber-600">
                    {followUpsQ.data.summary.leadsWithoutNextActivity}
                  </p>
                </Card>
              </div>
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Follow-ups by Activity Type</h2>
                <HorizontalBarList
                  items={followUpsQ.data.byActivityType.map((a) => ({
                    label: `${a.taskType} (${a.completed} completed)`,
                    value: a.total,
                  }))}
                />
              </Card>
            </div>
          )
        ))}

      {/* Quotation Analytics */}
      {tab === 'quotations' &&
        (quotesQ.isLoading ? (
          <Spinner />
        ) : (
          quotesQ.data && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Acceptance Rate</p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-700">
                    {quotesQ.data.rates.acceptanceRate !== null
                      ? `${quotesQ.data.rates.acceptanceRate}%`
                      : 'N/A'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {quotesQ.data.rates.rateFormula}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Submitted in Period</p>
                  <p className="mt-1 text-2xl font-semibold">{quotesQ.data.counts.submittedInPeriod}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {quotesQ.data.counts.draftsExcludedFromSent} unsent drafts excluded
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Avg Customer Response</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {quotesQ.data.rates.averageResponseHours !== null
                      ? `${quotesQ.data.rates.averageResponseHours} hrs`
                      : 'N/A'}
                  </p>
                </Card>
              </div>

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Financial Totals by Currency (Separated)
                </h2>
                {quotesQ.data.totalsByCurrency.length === 0 ? (
                  <p className="text-xs text-slate-500">No submitted quotations in this period.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 pr-4">Currency</th>
                          <th className="py-2 pr-4 text-right">Quoted</th>
                          <th className="py-2 pr-4 text-right">Accepted</th>
                          <th className="py-2 pr-4 text-right">Rejected</th>
                          <th className="py-2 text-right">Pending</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {quotesQ.data.totalsByCurrency.map((row) => (
                          <tr key={row.currency}>
                            <td className="py-2 pr-4 font-semibold">{row.currency}</td>
                            <td className="py-2 pr-4 text-right">
                              {formatMoney(row.totalQuotedValue, row.currency)}
                            </td>
                            <td className="py-2 pr-4 text-right text-emerald-700 font-medium">
                              {formatMoney(row.acceptedValue, row.currency)}
                            </td>
                            <td className="py-2 pr-4 text-right text-red-600">
                              {formatMoney(row.rejectedValue, row.currency)}
                            </td>
                            <td className="py-2 text-right">
                              {formatMoney(row.pendingValue, row.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )
        ))}

      {/* Team Performance */}
      {tab === 'employees' &&
        (empQ.isLoading ? (
          <Spinner />
        ) : (
          empQ.data && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Team Performance</h2>
                <Badge tone="neutral">{empQ.data.scope === 'SELF_ONLY' ? 'My Metrics' : 'Workspace Team'}</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Employee</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4 text-right">Leads</th>
                      <th className="py-2 pr-4 text-right">Won</th>
                      <th className="py-2 pr-4 text-right">Completed Tasks</th>
                      <th className="py-2 pr-4 text-right">Overdue</th>
                      <th className="py-2 text-right">Quotations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {empQ.data.employees.map((e) => (
                      <tr key={e.userId}>
                        <td className="py-2 pr-4 font-semibold text-slate-900">{e.name}</td>
                        <td className="py-2 pr-4 text-slate-500">{e.role}</td>
                        <td className="py-2 pr-4 text-right">{e.leadsAssigned}</td>
                        <td className="py-2 pr-4 text-right text-emerald-700">{e.leadsWon}</td>
                        <td className="py-2 pr-4 text-right">{e.followUpsCompleted}</td>
                        <td className="py-2 pr-4 text-right text-red-600">{e.followUpsOverdue}</td>
                        <td className="py-2 text-right">{e.quotationsHandled}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )
        ))}

      {/* Industry Insights */}
      {tab === 'industry' &&
        (indQ.isLoading ? (
          <Spinner />
        ) : (
          indQ.data && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge tone="brand">{indQ.data.industryKey}</Badge>
                {indQ.data.businessType && (
                  <span className="text-xs text-slate-600">{indQ.data.businessType}</span>
                )}
              </div>
              {indQ.data.fieldBreakdowns.length === 0 ? (
                <Card className="p-6 text-center text-xs text-slate-500">
                  No populated industry custom fields (Select, Radio, Boolean) found yet.
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {indQ.data.fieldBreakdowns.map((fb) => (
                    <Card key={`${fb.entityType}-${fb.fieldKey}`} className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">{fb.label}</h3>
                        <Badge tone="neutral">{fb.entityType}</Badge>
                      </div>
                      <HorizontalBarList
                        items={fb.distribution.map((d) => ({ label: d.value, value: d.count }))}
                      />
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )
        ))}

      {/* Custom Reports */}
      {tab === 'custom' && (
        <CustomReportBuilder workspaceId={workspaceId} period={period} canManage={canManage} />
      )}
    </div>
  );
}
