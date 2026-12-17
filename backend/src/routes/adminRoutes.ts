import { Router } from 'express';
import {
  getDashboardStats,
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  resetEmployeeDay,
  getRealtimeGrid,
  getScreenshots,
  exportScreenshotsZip,
  getActivityTimeline,
  getAppAnalytics,
  getWebAnalytics,
  getYouTubeAnalytics,
  getTimesheets,
  deleteTimesheet,
  exportTimesheetsCSV,
  getSettings,
  updateSettings,
  addOfflineTimeAdmin,
  deleteOfflineTimeAdmin,
  getDetailedReports,
  wipeDatabaseData,
  getActivityStream,
  getAdminAccounts,
  changeAdminCredentials,
  executeConsoleCommand
} from '../controllers/adminController';
import { authenticateToken, requireAdmin, requireStrictAdmin } from '../middleware/auth';

const router = Router();

// Enforce authentication & Admin/Manager verification on all admin routes
router.use(authenticateToken, requireAdmin);

// System Reset (Super Admin only)
router.post('/system/wipe-database', requireStrictAdmin, wipeDatabaseData);

// Detailed Reports
router.get('/reports/detailed', getDetailedReports);

// Dashboard
router.get('/dashboard', getDashboardStats);

// Employees (Manager read-only; mutating/destructive actions strictly ADMIN only)
router.get('/employees', getEmployees);
router.post('/employees', requireStrictAdmin, createEmployee);
router.put('/employees/:id', requireStrictAdmin, updateEmployee);
router.delete('/employees/:id', requireStrictAdmin, deleteEmployee);
router.post('/employees/:id/reset-today', requireStrictAdmin, resetEmployeeDay);

// Real-Time Grid
router.get('/realtime', getRealtimeGrid);

// Screenshots Gallery & ZIP Export
router.get('/screenshots', getScreenshots);
router.get('/screenshots/export-zip', exportScreenshotsZip);

// Activity Timeline
router.get('/timeline', getActivityTimeline);

// Analytics
router.get('/analytics/apps', getAppAnalytics);
router.get('/analytics/websites', getWebAnalytics);
router.get('/analytics/youtube', getYouTubeAnalytics);
router.get('/analytics/stream', getActivityStream);

// Offline Time Admin (Super Admin only)
router.post('/offline-time', requireStrictAdmin, addOfflineTimeAdmin);
router.delete('/offline-time/:id', requireStrictAdmin, deleteOfflineTimeAdmin);

// Timesheets & CSV Export (Delete strictly ADMIN only)
router.get('/timesheets', getTimesheets);
router.delete('/timesheets/:id', requireStrictAdmin, deleteTimesheet);
router.get('/timesheets/export-csv', exportTimesheetsCSV);

// System Settings (Super Admin only)
router.get('/settings', requireStrictAdmin, getSettings);
router.put('/settings', requireStrictAdmin, updateSettings);

// Change Management — Managers only receive/update their own account
router.get('/change-management/accounts', getAdminAccounts);
router.put('/change-management/credentials', changeAdminCredentials);

// VPS Console — Execute shell command on server (Super Admin only)
router.post('/console/exec', requireStrictAdmin, executeConsoleCommand);

export default router;
