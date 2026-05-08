// ============================================================================
// Database Seed — Initial data for development
// ============================================================================

import { PrismaClient, RoleName } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/common/constants';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // 1. Create roles
  const roles: Record<string, any> = {};
  for (const roleName of Object.values(RoleName)) {
    roles[roleName] = await prisma.role.upsert({
      where: { name: roleName },
      update: { permissions: DEFAULT_ROLE_PERMISSIONS[roleName] || [] },
      create: {
        name: roleName,
        description: `${roleName} role`,
        permissions: DEFAULT_ROLE_PERMISSIONS[roleName] || [],
      },
    });
    console.log(`  ✅ Role: ${roleName}`);
  }

  // 2. Create departments
  const departments = [
    { name: 'Engineering', code: 'ENG', description: 'Engineering department' },
    { name: 'Human Resources', code: 'HR', description: 'HR department' },
    { name: 'Operations', code: 'OPS', description: 'Operations department' },
    { name: 'Finance', code: 'FIN', description: 'Finance department' },
    { name: 'Technical Support', code: 'TECH', description: 'Technical support' },
  ];

  const deptRecords: Record<string, any> = {};
  for (const dept of departments) {
    deptRecords[dept.code] = await prisma.department.upsert({
      where: { code: dept.code },
      update: {},
      create: dept,
    });
    console.log(`  ✅ Department: ${dept.name}`);
  }

  // 3. Create shifts
  const shifts = [
    { name: 'Morning Shift', code: 'MORNING', startTime: '08:00', endTime: '17:00', graceMinutes: 15 },
    { name: 'Afternoon Shift', code: 'AFTERNOON', startTime: '14:00', endTime: '22:00', graceMinutes: 15 },
    { name: 'Night Shift', code: 'NIGHT', startTime: '22:00', endTime: '06:00', graceMinutes: 15 },
    { name: 'Flexible', code: 'FLEX', startTime: '07:00', endTime: '16:00', graceMinutes: 60, isFlexible: true, flexStartMin: '07:00', flexStartMax: '10:00' },
  ];

  const shiftRecords: Record<string, any> = {};
  for (const shift of shifts) {
    shiftRecords[shift.code] = await prisma.shift.upsert({
      where: { code: shift.code },
      update: {},
      create: shift,
    });
    console.log(`  ✅ Shift: ${shift.name}`);
  }

  // 4. Create admin user
  const hashedPassword = await bcrypt.hash('Admin@123', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@attendance.com' },
    update: {},
    create: {
      employeeId: 'ADM001',
      email: 'admin@attendance.com',
      password: hashedPassword,
      firstName: 'Super',
      lastName: 'Admin',
      roleId: roles.SUPER_ADMIN.id,
      departmentId: deptRecords.ENG.id,
      shiftId: shiftRecords.MORNING.id,
    },
  });
  console.log(`  ✅ Admin user: ${admin.email}`);

  // 5. Create sample employees
  const sampleEmployees = [
    { employeeId: 'EMP001', email: 'hr@attendance.com', firstName: 'HR', lastName: 'Manager', role: 'HR', dept: 'HR' },
    { employeeId: 'EMP002', email: 'manager@attendance.com', firstName: 'Team', lastName: 'Manager', role: 'MANAGER', dept: 'ENG' },
    { employeeId: 'EMP003', email: 'employee@attendance.com', firstName: 'John', lastName: 'Doe', role: 'EMPLOYEE', dept: 'ENG' },
    { employeeId: 'EMP004', email: 'tech@attendance.com', firstName: 'Tech', lastName: 'Support', role: 'TECHNICIAN', dept: 'TECH' },
  ];

  for (const emp of sampleEmployees) {
    await prisma.user.upsert({
      where: { email: emp.email },
      update: {},
      create: {
        employeeId: emp.employeeId,
        email: emp.email,
        password: hashedPassword,
        firstName: emp.firstName,
        lastName: emp.lastName,
        roleId: roles[emp.role].id,
        departmentId: deptRecords[emp.dept].id,
        shiftId: shiftRecords.MORNING.id,
      },
    });
    console.log(`  ✅ Employee: ${emp.email}`);
  }

  // 6. Create default office location
  await prisma.officeLocation.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Main Office',
      address: 'Jl. Example No. 123, Jakarta',
      latitude: -6.2088,
      longitude: 106.8456,
      radius: 100,
    },
  });
  console.log('  ✅ Office location: Main Office');

  console.log('\n✅ Seeding completed!');
  console.log('\n📋 Default credentials:');
  console.log('   Admin: admin@attendance.com / Admin@123');
  console.log('   HR: hr@attendance.com / Admin@123');
  console.log('   Manager: manager@attendance.com / Admin@123');
  console.log('   Employee: employee@attendance.com / Admin@123');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
