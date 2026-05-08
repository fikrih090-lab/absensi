// ============================================================================
// Constants — System-wide constants and configuration values
// ============================================================================

/**
 * Queue names for BullMQ job processing.
 */
export const QUEUE_NAMES = {
  ATTENDANCE_SYNC: 'attendance-sync',
  EXCEL_EXPORT: 'excel-export',
  GOOGLE_SHEET_SYNC: 'google-sheet-sync',
  NOTIFICATION: 'notification-queue',
  REPORT_GENERATION: 'report-generation',
} as const;

/**
 * WebSocket event names for real-time communication.
 */
export const WS_EVENTS = {
  ATTENDANCE_UPDATE: 'attendance:update',
  ATTENDANCE_CHECKIN: 'attendance:checkin',
  ATTENDANCE_CHECKOUT: 'attendance:checkout',
  DASHBOARD_UPDATE: 'dashboard:update',
  EMPLOYEE_STATUS: 'employee:status',
  NOTIFICATION: 'notification:new',
  SYNC_STATUS: 'sync:status',
} as const;

/**
 * Permission keys for RBAC.
 */
export const PERMISSIONS = {
  // Attendance
  ATTENDANCE_VIEW_OWN: 'attendance:view:own',
  ATTENDANCE_VIEW_ALL: 'attendance:view:all',
  ATTENDANCE_VIEW_DEPARTMENT: 'attendance:view:department',
  ATTENDANCE_CREATE: 'attendance:create',
  ATTENDANCE_UPDATE: 'attendance:update',
  ATTENDANCE_DELETE: 'attendance:delete',
  ATTENDANCE_APPROVE: 'attendance:approve',

  // User management
  USER_VIEW: 'user:view',
  USER_CREATE: 'user:create',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',

  // Department
  DEPARTMENT_MANAGE: 'department:manage',

  // Shift
  SHIFT_MANAGE: 'shift:manage',

  // Leave
  LEAVE_VIEW_OWN: 'leave:view:own',
  LEAVE_VIEW_ALL: 'leave:view:all',
  LEAVE_CREATE: 'leave:create',
  LEAVE_APPROVE: 'leave:approve',

  // Reports
  REPORT_VIEW: 'report:view',
  REPORT_EXPORT: 'report:export',

  // Settings
  SETTINGS_MANAGE: 'settings:manage',

  // Notifications
  NOTIFICATION_MANAGE: 'notification:manage',

  // Google Sheets
  GOOGLE_SHEETS_MANAGE: 'google-sheets:manage',
} as const;

/**
 * Default role permissions mapping.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: Object.values(PERMISSIONS),
  HR: [
    PERMISSIONS.ATTENDANCE_VIEW_ALL,
    PERMISSIONS.ATTENDANCE_APPROVE,
    PERMISSIONS.USER_VIEW,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.DEPARTMENT_MANAGE,
    PERMISSIONS.SHIFT_MANAGE,
    PERMISSIONS.LEAVE_VIEW_ALL,
    PERMISSIONS.LEAVE_APPROVE,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.NOTIFICATION_MANAGE,
  ],
  MANAGER: [
    PERMISSIONS.ATTENDANCE_VIEW_DEPARTMENT,
    PERMISSIONS.ATTENDANCE_APPROVE,
    PERMISSIONS.USER_VIEW,
    PERMISSIONS.LEAVE_VIEW_ALL,
    PERMISSIONS.LEAVE_APPROVE,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.REPORT_EXPORT,
  ],
  EMPLOYEE: [
    PERMISSIONS.ATTENDANCE_VIEW_OWN,
    PERMISSIONS.ATTENDANCE_CREATE,
    PERMISSIONS.LEAVE_VIEW_OWN,
    PERMISSIONS.LEAVE_CREATE,
  ],
  TECHNICIAN: [
    PERMISSIONS.ATTENDANCE_VIEW_OWN,
    PERMISSIONS.ATTENDANCE_CREATE,
    PERMISSIONS.LEAVE_VIEW_OWN,
    PERMISSIONS.LEAVE_CREATE,
  ],
};

/**
 * File upload constraints.
 */
export const FILE_UPLOAD = {
  MAX_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  PHOTO_QUALITY: 80,
} as const;

/**
 * Pagination defaults.
 */
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;
