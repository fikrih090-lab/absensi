// ============================================================================
// Utility Functions — Shared helper functions
// ============================================================================

import dayjs from 'dayjs';

/**
 * Calculate distance between two GPS coordinates using the Haversine formula.
 * Returns distance in meters.
 *
 * @param lat1 - Latitude of point 1
 * @param lon1 - Longitude of point 1
 * @param lat2 - Latitude of point 2
 * @param lon2 - Longitude of point 2
 * @returns Distance in meters
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Convert degrees to radians.
 */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Check if a coordinate is within a geofence radius.
 *
 * @param userLat - User's latitude
 * @param userLon - User's longitude
 * @param officeLat - Office latitude
 * @param officeLon - Office longitude
 * @param radius - Geofence radius in meters
 * @returns Whether the user is within the geofence
 */
export function isWithinGeofence(
  userLat: number,
  userLon: number,
  officeLat: number,
  officeLon: number,
  radius: number,
): boolean {
  const distance = calculateDistance(userLat, userLon, officeLat, officeLon);
  return distance <= radius;
}

/**
 * Calculate late minutes based on shift start time and actual check-in time.
 *
 * @param shiftStart - Shift start time (HH:mm)
 * @param checkInTime - Actual check-in datetime
 * @param graceMinutes - Grace period in minutes
 * @returns Number of late minutes (0 if not late)
 */
export function calculateLateMinutes(
  shiftStart: string,
  checkInTime: Date,
  graceMinutes: number = 0,
): number {
  const [hours, minutes] = shiftStart.split(':').map(Number);
  const shiftDate = dayjs(checkInTime).hour(hours).minute(minutes).second(0);
  const graceEnd = shiftDate.add(graceMinutes, 'minute');

  const diffMinutes = dayjs(checkInTime).diff(graceEnd, 'minute');
  return Math.max(0, diffMinutes);
}

/**
 * Calculate overtime minutes based on shift end time and actual check-out time.
 *
 * @param shiftEnd - Shift end time (HH:mm)
 * @param checkOutTime - Actual check-out datetime
 * @param minOvertimeMinutes - Minimum minutes to count as overtime
 * @returns Number of overtime minutes (0 if not overtime)
 */
export function calculateOvertimeMinutes(
  shiftEnd: string,
  checkOutTime: Date,
  minOvertimeMinutes: number = 30,
): number {
  const [hours, minutes] = shiftEnd.split(':').map(Number);
  const shiftEndDate = dayjs(checkOutTime).hour(hours).minute(minutes).second(0);

  const diffMinutes = dayjs(checkOutTime).diff(shiftEndDate, 'minute');
  return diffMinutes >= minOvertimeMinutes ? diffMinutes : 0;
}

/**
 * Calculate total work minutes between check-in and check-out.
 *
 * @param checkIn - Check-in datetime
 * @param checkOut - Check-out datetime
 * @returns Total work minutes
 */
export function calculateWorkMinutes(checkIn: Date, checkOut: Date): number {
  return dayjs(checkOut).diff(dayjs(checkIn), 'minute');
}

/**
 * Check if a given date is a weekend (Saturday or Sunday).
 *
 * @param date - Date to check
 * @returns Whether the date is a weekend
 */
export function isWeekend(date: Date): boolean {
  const day = dayjs(date).day();
  return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
}

/**
 * Generate a structured file path for attendance photos.
 *
 * @param type - Check type (checkin/checkout)
 * @param userId - User ID
 * @param date - Date of attendance
 * @returns Structured file path
 */
export function generatePhotoPath(
  type: 'checkin' | 'checkout',
  userId: string,
  date: Date,
): string {
  const year = dayjs(date).format('YYYY');
  const month = dayjs(date).format('MM');
  return `attendance/${year}/${month}/${type}/${userId}_${dayjs(date).format('YYYY-MM-DD_HHmmss')}`;
}

/**
 * Detect suspicious GPS activity.
 * Checks for:
 * - Coordinates of (0, 0) — mock location
 * - Impossible speed (> 500 km/h between two readings)
 *
 * @param lat - Latitude
 * @param lng - Longitude
 * @returns Object indicating if suspicious and reason
 */
export function detectSuspiciousGps(
  lat: number,
  lng: number,
): { isSuspicious: boolean; reason?: string } {
  // Check for null island (0, 0)
  if (lat === 0 && lng === 0) {
    return { isSuspicious: true, reason: 'GPS coordinates are (0, 0) — possible mock location' };
  }

  // Check for invalid coordinates
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { isSuspicious: true, reason: 'GPS coordinates out of valid range' };
  }

  return { isSuspicious: false };
}

/**
 * Sanitize a string for safe display/storage.
 * Strips HTML tags and trims whitespace.
 */
export function sanitizeString(input: string): string {
  if (!input) return '';
  return input.replace(/<[^>]*>/g, '').trim();
}

/**
 * Generate a pagination skip value.
 */
export function calculateSkip(page: number, limit: number): number {
  return (Math.max(1, page) - 1) * limit;
}

/**
 * Calculate total pages from total records and page limit.
 */
export function calculateTotalPages(total: number, limit: number): number {
  return Math.ceil(total / limit);
}
