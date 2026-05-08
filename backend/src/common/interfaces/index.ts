// ============================================================================
// Common Interfaces — Shared type definitions
// ============================================================================

/**
 * JWT payload structure stored in the access token.
 */
export interface JwtPayload {
  sub: string;          // User ID
  email: string;
  employeeId: string;
  role: string;         // Role name
  permissions: string[];
  departmentId?: string;
  iat?: number;         // Issued at
  exp?: number;         // Expiration
}

/**
 * JWT refresh token payload.
 */
export interface JwtRefreshPayload {
  sub: string;
  deviceId: string;
  iat?: number;
  exp?: number;
}

/**
 * Paginated query parameters.
 */
export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
}

/**
 * Paginated response wrapper.
 */
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * GPS coordinate pair.
 */
export interface GpsCoordinate {
  latitude: number;
  longitude: number;
}

/**
 * Attendance check payload (from client).
 */
export interface AttendanceCheckPayload {
  latitude: number;
  longitude: number;
  photo?: Express.Multer.File;
  deviceId: string;
  deviceTimestamp: string;
  offlineId?: string;
  address?: string;
}

/**
 * File upload result.
 */
export interface FileUploadResult {
  url: string;
  path: string;
  fileName: string;
  size: number;
  mimeType: string;
}

/**
 * Queue job data types.
 */
export interface ExportJobData {
  userId: string;
  type: string;
  filters: Record<string, any>;
  exportHistoryId: string;
}

export interface GoogleSheetSyncJobData {
  syncLogId: string;
  spreadsheetId: string;
  sheetName: string;
  records: any[];
}

export interface NotificationJobData {
  userId: string;
  channel: string;
  title: string;
  message: string;
  metadata?: Record<string, any>;
}
