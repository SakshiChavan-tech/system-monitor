import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { generateToken } from '../utils/jwt';
import { AuthenticatedRequest } from '../middleware/auth';
import { socketService } from '../services/socketService';
import { getCompanyTodayString, getShiftDateString } from '../utils/timeZone';

export async function login(req: Request, res: Response) {
  try {
    const { email, password, clientType } = req.body;
    const isWebClient = clientType === 'WEB';

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail }
    });

    if (!user) {
      return res.status(401).json({ success: false, message: `Invalid email or password. No account found for '${cleanEmail}'.` });
    }

    if (!user.isActive) {
      return res.status(401).json({ success: false, message: `Account '${cleanEmail}' is deactivated. Please contact Super Admin.` });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: `Incorrect password for '${cleanEmail}'. Please enter the exact password created in Super Admin.` });
    }

    // Clear stale lastActiveAt on login so standby before START WORK doesn't inject break gaps.
    // Enforce single-device login for desktop agent sessions without kicking Employee Web Portal sessions.
    const enforceSingleDevice = user.role === 'EMPLOYEE' && !isWebClient;
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(isWebClient ? {} : { status: 'ONLINE', lastActiveAt: null }),
        ...(enforceSingleDevice ? { tokenVersion: { increment: 1 } } : {})
      },
      select: { tokenVersion: true }
    });

    if (enforceSingleDevice) {
      socketService.disconnectUserSockets(user.id);
    }

    // Handle Attendance Clock-In for today
    // Standby mode: attendance clock-in is only triggered when employee explicitly starts work
    // (Handled when first activity batch is received from tracking start)

    // Fetch system settings
    let settings = await prisma.systemSetting.findUnique({ where: { id: 'global' } });
    if (!settings) {
      settings = await prisma.systemSetting.create({
        data: {
          id: 'global',
          screenshotInterval: 10,
          idleThreshold: 5,
          retentionDays: 30,
          companyName: 'Improx Group'
        }
      });
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      tokenVersion: updatedUser.tokenVersion
    });

    if (!isWebClient) {
      socketService.broadcastUserPresence(user.id, 'STANDBY', {
        name: user.name,
        lastActiveAt: new Date()
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        shift: user.shift,
        status: 'STANDBY'
      },
      settings: {
        screenshotInterval: settings.screenshotInterval,
        idleThreshold: settings.idleThreshold,
        companyName: settings.companyName
      }
    });
  } catch (error: any) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error during login', error: error.message });
  }
}

export async function logout(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID missing' });
    }

    const now = new Date();

    // Mark user offline and read their shift to close the right workday attendance row
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        status: 'OFFLINE',
        lastActiveAt: now,
        currentApp: null,
        currentTitle: null,
        currentDomain: null
      },
      select: { shift: true }
    });

    const today = getShiftDateString(now, updatedUser.shift);

    // Record Clock-Out time on the active shift
    await prisma.attendance.updateMany({
      where: {
        userId,
        OR: [{ date: today }, { clockOutAt: null }]
      },
      data: { clockOutAt: now }
    });

    socketService.broadcastUserPresence(userId, 'OFFLINE');

    return res.status(200).json({ success: true, message: 'Clocked out and logged out successfully' });
  } catch (error: any) {
    console.error('Logout error:', error);
    return res.status(500).json({ success: false, message: 'Error during logout', error: error.message });
  }
}

export async function getProfile(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        shift: true,
        status: true,
        lastActiveAt: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({ success: true, user });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}
