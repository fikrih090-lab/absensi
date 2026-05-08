// ============================================================================
// Custom Decorators — Reusable parameter decorators
// ============================================================================

import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';

/**
 * @CurrentUser() — Extracts the authenticated user from the request.
 *
 * Usage:
 *   @Get('profile')
 *   getProfile(@CurrentUser() user: JwtPayload) { ... }
 *
 *   @Get('profile')
 *   getProfile(@CurrentUser('id') userId: string) { ... }
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return null;
    return data ? user[data] : user;
  },
);

/**
 * @Roles() — Metadata decorator for role-based access control.
 *
 * Usage:
 *   @Roles('SUPER_ADMIN', 'HR')
 *   @Get('users')
 *   getUsers() { ... }
 */
export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/**
 * @Permissions() — Metadata decorator for permission-based access control.
 *
 * Usage:
 *   @Permissions('attendance:view:all')
 *   @Get('attendances')
 *   getAttendances() { ... }
 */
export const PERMISSIONS_KEY = 'permissions';
export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/**
 * @Public() — Marks a route as public (no auth required).
 *
 * Usage:
 *   @Public()
 *   @Post('login')
 *   login() { ... }
 */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * @ApiPagination() — Documents pagination query parameters for Swagger.
 */
export const API_PAGINATION_KEY = 'apiPagination';
export const ApiPagination = () => SetMetadata(API_PAGINATION_KEY, true);
