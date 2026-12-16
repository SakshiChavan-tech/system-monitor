import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';

export async function seedInitialAdmin() {
  try {
    // Only seed default admin accounts on a fresh database (never overwrite customized admin credentials on restart)
    const existingAdminCount = await prisma.user.count({
      where: { role: 'ADMIN' }
    });

    if (existingAdminCount === 0) {
      const adminAccounts = [
        {
          email: 'admin@improx.com',
          pass: 'Admin@123456',
          name: 'System Admin'
        },
        {
          email: 'monitoradmin@improxgroup.com1234',
          pass: '#admin0089000#',
          name: 'Super Admin'
        }
      ];

      for (const acc of adminAccounts) {
        const hashedPassword = await bcrypt.hash(acc.pass, 10);
        await prisma.user.create({
          data: {
            name: acc.name,
            email: acc.email,
            password: hashedPassword,
            role: 'ADMIN',
            department: 'Executive',
            shift: 'General',
            isActive: true,
            status: 'OFFLINE'
          }
        });
        console.log(`✅ Initial admin account created: ${acc.email}`);
      }
    }

    // Ensure SystemSetting exists
    const settings = await prisma.systemSetting.findUnique({ where: { id: 'global' } });
    if (!settings) {
      await prisma.systemSetting.create({
        data: {
          id: 'global',
          screenshotInterval: 10,
          idleThreshold: 1,
          retentionDays: 30,
          companyName: 'Improx Group'
        }
      });
      console.log('✅ Global System Settings initialized.');
    }
  } catch (error) {
    console.error('⚠️ Seeding error:', error);
  }
}

if (require.main === module) {
  seedInitialAdmin().then(() => process.exit(0));
}
