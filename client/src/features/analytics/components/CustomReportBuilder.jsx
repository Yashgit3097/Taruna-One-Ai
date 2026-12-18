import React, { useMemo, useState } from 'react';
import { Play, Save, Trash2 } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import {
  useCreateSavedReport,
  useDeleteSavedReport,
  useRunCustomReport,
  useSavedReports,
} from '../hooks/useAnalytics.js';
import { HorizontalBarList } from './AnalyticsCharts.jsx';

const DATA_SOURCE_META = {
  LEADS: {
    label: 'Leads',
    groupBy: ['status', 'priority', 'source', 'date'],
    numericFields: ['estimatedValue'],
    entityType: 'LEAD',
  },
  CONTACTS: {
    label: 'Contacts',
    groupBy: ['contactType', 'date'],
    numericFields: [],
    entityType: 'CONTACT',
  },
  TASKS: {
    label: 'Tasks & Follow-ups',
    groupBy: ['status', 'priority', 'taskType', 'date'],
    numericFields: [],
    entityType: null,
  },
  QUOTATIONS: {
    label: 'Quotations',
    groupBy: ['status', 'currency', 'date'],
    numericFields: ['grandTotal', 'subtotal', 'taxAmount'],
    entityType: 'QUOTATION',
  },
  CRM_ACTIVITIES: {
    label: 'CRM Activities',
    groupBy: ['entityType', 'actionType', 'date'],
    numericFields: [],
    entityType: null,
  },
  AUTOMATION_EXECUTIONS: {
    label: 'Automation Executions',
    groupBy: ['status', 'entityType', 'date'],
    numericFields: [],
    entityType: null,
  },
};

export function CustomReportBuilder({ workspaceId, period, canManage = false }) {
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const { data: savedReports = [] } = useSavedReports(workspaceId);
  const runMutation = useRunCustomReport(workspaceId);
  const saveMutation = useCreateSavedReport(workspaceId);
  const deleteMutation = useDeleteSavedReport(workspaceId);

  const [reportName, setReportName] = useState('');
  const [dataSource, setDataSource] = useState('LEADS');
  const [aggregation, setAggregation] = useState('COUNT');
  const [metricField, setMetricField] = useState('');
  const [groupBy, setGroupBy] = useState('status');
  const [chartType, setChartType] = useState('BAR');
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const meta = DATA_SOURCE_META[dataSource];

  const customGroupOptions = useMemo(() => {
    if (!meta.entityType || !crmConfig) return [];
    const list =
      meta.entityType === 'LEAD'
        ? crmConfig.leadFields
        : meta.entityType === 'CONTACT'
          ? crmConfig.contactFields
          : crmConfig.quotationFields;
    return (list || [])
      .filter((f) => f.isActive !== false)
      .map((f) => ({ value: `custom:${f.fieldKey}`, label: `Custom: ${f.label}` }));
  }, [meta.entityType, crmConfig]);

  const handleSourceChange = (nextSource) => {
    setDataSource(nextSource);
    const nextMeta = DATA_SOURCE_META[nextSource];
    setGroupBy(nextMeta.groupBy[0]);
    setAggregation('COUNT');
    setMetricField('');
  };

  const buildConfig = () => ({
    dataSource,
    aggregation,
    metricField: aggregation === 'COUNT' ? null : metricField || meta.numericFields[0] || null,
    groupBy,
    period,
  });

  const handleRun = async (cfgOverride = null) => {
    setErrorMsg('');
    try {
      const res = await runMutation.mutateAsync(cfgOverride || buildConfig());
      setResult(res);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to run report');
    }
  };

  const handleSave = async () => {
    if (!reportName.trim()) {
      setErrorMsg('Enter a report name before saving.');
      return;
    }
    setErrorMsg('');
    try {
      await saveMutation.mutateAsync({
        name: reportName.trim(),
        dataSource,
        chartType,
        config: buildConfig(),
      });
      setReportName('');
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save report');
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Custom Report Builder</h2>
            <p className="text-xs text-slate-500">
              Query allowlisted CRM entities, custom fields, and aggregations safely.
            </p>
          </div>
          <Button size="sm" disabled={runMutation.isPending} onClick={() => handleRun()}>
            <Play className="h-3.5 w-3.5" />
            Run Report
          </Button>
        </div>

        {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-medium text-slate-700">Data Source</label>
            <select
              value={dataSource}
              onChange={(e) => handleSourceChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
            >
              {Object.entries(DATA_SOURCE_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Aggregation</label>
            <select
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
            >
              <option value="COUNT">Count</option>
              {meta.numericFields.length > 0 && (
                <>
                  <option value="SUM">Sum</option>
                  <option value="AVG">Average</option>
                </>
              )}
            </select>
          </div>

          {aggregation !== 'COUNT' && (
            <div>
              <label className="block text-xs font-medium text-slate-700">Numeric Field</label>
              <select
                value={metricField || meta.numericFields[0] || ''}
                onChange={(e) => setMetricField(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                {meta.numericFields.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Group By</label>
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
            >
              {meta.groupBy.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
              {customGroupOptions.map((cg) => (
                <option key={cg.value} value={cg.value}>
                  {cg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Display</label>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
            >
              <option value="BAR">Bar Chart</option>
              <option value="TABLE">Table</option>
            </select>
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <input
              type="text"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              placeholder="Save report as..."
              className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
            />
            <Button
              size="sm"
              variant="secondary"
              disabled={saveMutation.isPending}
              onClick={handleSave}
            >
              <Save className="h-3.5 w-3.5" />
              Save Report
            </Button>
          </div>
        )}
      </Card>

      {result && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {result.dataSource} · {result.aggregation} by {result.groupBy}
            </h3>
            <Badge tone="neutral">{result.totalRecords} matching records</Badge>
          </div>

          {chartType === 'TABLE' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Group</th>
                    <th className="py-2 pr-4 text-right">Value</th>
                    <th className="py-2 text-right">Records</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.series.map((row) => (
                    <tr key={row.label}>
                      <td className="py-2 pr-4 font-medium text-slate-900">{row.label}</td>
                      <td className="py-2 pr-4 text-right font-semibold">{row.value}</td>
                      <td className="py-2 text-right text-slate-500">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <HorizontalBarList items={result.series} />
          )}
        </Card>
      )}

      {savedReports.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Saved Workspace Reports</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedReports.map((rep) => (
              <div
                key={rep.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">{rep.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {rep.dataSource} · {rep.chartType}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDataSource(rep.dataSource);
                      setChartType(rep.chartType || 'BAR');
                      handleRun(rep.config);
                    }}
                  >
                    Run
                  </Button>
                  {canManage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600"
                      onClick={() => deleteMutation.mutate(rep.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
