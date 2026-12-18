import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendSuccess } from '../../../common/utils/response.js';
import { analyticsExportService } from '../services/analyticsExportService.js';
import { analyticsService } from '../services/analyticsService.js';
import { customReportService } from '../services/customReportService.js';

export const analyticsController = {
  getCrmOverview: asyncHandler(async (req, res) => {
    const data = await analyticsService.getCrmOverview({
      workspace: req.workspace,
      period: req.query.period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return sendSuccess(res, data);
  }),

  getLeadAnalytics: asyncHandler(async (req, res) => {
    const data = await analyticsService.getLeadAnalytics({
      workspace: req.workspace,
      period: req.query.period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      granularity: req.query.granularity,
    });
    return sendSuccess(res, data);
  }),

  getCustomerAnalytics: asyncHandler(async (req, res) => {
    const data = await analyticsService.getCustomerAnalytics({
      workspace: req.workspace,
      period: req.query.period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return sendSuccess(res, data);
  }),

  getFollowUpAnalytics: asyncHandler(async (req, res) => {
    const data = await analyticsService.getFollowUpAnalytics({
      workspace: req.workspace,
      period: req.query.period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return sendSuccess(res, data);
  }),

  getQuotationAnalytics: asyncHandler(async (req, res) => {
    const data = await analyticsService.getQuotationAnalytics({
      workspace: req.workspace,
      period: req.query.period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return sendSuccess(res, data);
  }),

  getEmployeePerformance: asyncHandler(async (req, res) => {
    const data = await analyticsService.getEmployeePerformance({
      workspace: req.workspace,
      period: req.query.period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      actorUser: req.auth.user,
      actorRole: req.membership?.role,
      filterEmployeeId: req.query.employeeId || null,
    });
    return sendSuccess(res, data);
  }),

  getIndustryAnalytics: asyncHandler(async (req, res) => {
    const data = await analyticsService.getIndustryAnalytics({
      workspace: req.workspace,
    });
    return sendSuccess(res, data);
  }),

  runCustomReport: asyncHandler(async (req, res) => {
    const data = await customReportService.runReport({
      workspace: req.workspace,
      config: req.body,
    });
    return sendSuccess(res, data);
  }),

  listSavedReports: asyncHandler(async (req, res) => {
    const reports = await customReportService.listSavedReports(req.workspace.id);
    return sendSuccess(res, { reports });
  }),

  getSavedReport: asyncHandler(async (req, res) => {
    const report = await customReportService.getSavedReport(req.workspace.id, req.params.reportId);
    const result = await customReportService.runReport({
      workspace: req.workspace,
      config: report.config,
    });
    return sendSuccess(res, { report, result });
  }),

  createSavedReport: asyncHandler(async (req, res) => {
    const report = await customReportService.createSavedReport({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { report }, 'Saved report created', 201);
  }),

  updateSavedReport: asyncHandler(async (req, res) => {
    const report = await customReportService.updateSavedReport({
      workspaceId: req.workspace.id,
      reportId: req.params.reportId,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { report }, 'Saved report updated');
  }),

  deleteSavedReport: asyncHandler(async (req, res) => {
    await customReportService.deleteSavedReport({
      workspaceId: req.workspace.id,
      reportId: req.params.reportId,
    });
    return sendSuccess(res, null, 'Saved report deleted');
  }),

  exportCsv: asyncHandler(async (req, res) => {
    const type = String(req.query.type || 'leads');
    const period = req.query.period || 'last_30_days';
    let csv = '';
    let fileName = `crm-${type}.csv`;

    if (type === 'employees') {
      const data = await analyticsService.getEmployeePerformance({
        workspace: req.workspace,
        period,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
        actorUser: req.auth.user,
        actorRole: req.membership?.role,
      });
      csv = analyticsExportService.toCsv({
        headers: [
          { key: 'name', label: 'Employee' },
          { key: 'role', label: 'Role' },
          { key: 'leadsAssigned', label: 'Leads Assigned' },
          { key: 'leadsWon', label: 'Leads Won' },
          { key: 'leadsLost', label: 'Leads Lost' },
          { key: 'followUpsCompleted', label: 'Follow-ups Completed' },
          { key: 'followUpsOverdue', label: 'Overdue Tasks' },
          { key: 'quotationsHandled', label: 'Quotations Handled' },
        ],
        rows: data.employees,
      });
    } else if (type === 'quotations') {
      const data = await analyticsService.getQuotationAnalytics({
        workspace: req.workspace,
        period,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
      });
      csv = analyticsExportService.toCsv({
        headers: [
          { key: 'currency', label: 'Currency' },
          { key: 'quotedCount', label: 'Submitted Count' },
          { key: 'totalQuotedValue', label: 'Total Quoted Value' },
          { key: 'acceptedValue', label: 'Accepted Value' },
          { key: 'rejectedValue', label: 'Rejected Value' },
          { key: 'pendingValue', label: 'Pending Value' },
        ],
        rows: data.totalsByCurrency,
      });
    } else {
      const data = await analyticsService.getLeadAnalytics({
        workspace: req.workspace,
        period,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
      });
      csv = analyticsExportService.toCsv({
        headers: [
          { key: 'label', label: 'Stage' },
          { key: 'count', label: 'Leads Count' },
          { key: 'estimatedValue', label: 'Estimated Value' },
        ],
        rows: data.pipeline.stages,
      });
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).send(csv);
  }),
};
