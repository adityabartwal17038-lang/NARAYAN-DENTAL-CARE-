import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { patients, users } from '../db/schema.ts';
import { adminAuth } from './firebase-admin.ts';

declare global {
  var _dentalSessionSecret: string | undefined;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!global._dentalSessionSecret) {
    global._dentalSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._dentalSessionSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

interface SessionPayload {
  userId: number;
  uid: string;
  email: string;
  role: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const fullPayload: SessionPayload = { ...payload, exp };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `srn.${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('srn.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  role: 'patient' | 'admin';
  fullName: string;
  phone: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

const DEFAULT_OWNER_EMAIL = 'adityabartwal17038@gmail.com';

export function isBootstrapAdminEmail(email: string): boolean {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const normalized = email.trim().toLowerCase();
  return normalized === DEFAULT_OWNER_EMAIL || (Boolean(configured) && normalized === configured);
}

async function resolveAuthUserFromToken(token: string): Promise<AuthUser | null> {
  // 1. Check server-signed session token
  if (token.startsWith('srn.')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const rows = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
    const dbUser = rows[0];
    if (!dbUser || !dbUser.isActive) return null;
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      role: dbUser.role === 'admin' ? 'admin' : 'patient',
      fullName: dbUser.fullName,
      phone: dbUser.phone ?? '',
      isActive: dbUser.isActive,
    };
  }

  // 2. Verify Firebase ID Token (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();
    if (!email) return null;
    const fullName = decoded.name || email.split('@')[0] || 'Patient';

    const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    let dbUser = existing[0];

    if (!dbUser) {
      const byEmail = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1);

      if (byEmail[0]) {
        const updated = await db
          .update(users)
          .set({
            uid: decoded.uid,
            role: isBootstrapAdminEmail(email) ? 'admin' : byEmail[0].role,
            updatedAt: new Date(),
          })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        dbUser = updated[0];
      } else {
        const role = isBootstrapAdminEmail(email) ? 'admin' : 'patient';
        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email,
            role,
            fullName,
            phone: '',
            isActive: true,
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email, updatedAt: new Date() },
          })
          .returning();
        dbUser = inserted[0];

        if (role === 'patient') {
          await db
            .insert(patients)
            .values({
              userId: dbUser.id,
              fullName: dbUser.fullName,
              email: dbUser.email,
              phone: dbUser.phone || 'Pending',
              isDemo: false,
            })
            .onConflictDoUpdate({
              target: patients.email,
              set: { userId: dbUser.id, updatedAt: new Date() },
            });
        }
      }
    }

    if (!dbUser || !dbUser.isActive) return null;
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      role: dbUser.role === 'admin' ? 'admin' : 'patient',
      fullName: dbUser.fullName,
      phone: dbUser.phone ?? '',
      isActive: dbUser.isActive,
    };
  } catch {
    return null;
  }
}

export async function attachOptionalUser(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const resolved = await resolveAuthUserFromToken(token);
        if (resolved) {
          req.authUser = resolved;
        }
      } catch (err) {
        console.error('Optional auth error:', err);
      }
    }
  }
  next();
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const resolved = await resolveAuthUserFromToken(token);
  if (!resolved) {
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
  req.authUser = resolved;
  next();
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  next();
}
