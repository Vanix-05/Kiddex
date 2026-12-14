// Login tokens (JWT, HS256, signed with JWT_SECRET) for Teachers, admins and Students.
// A token holds only: sub = account id, role = "teacher" | "admin" | "student", tv = the
// account's tokenVersion. No email, name or School ID. A token is only accepted for its
// own role, so a Student token never passes requireTeacher or requireAdmin, and Teacher
// and admin tokens never pass requireStudent.
// Admin mode (revision step 7): a short Teacher token the Admin gets with "Open as
// Teacher". It also holds adm = the admin's id and atv = the admin's tokenVersion, and
// lasts 30 minutes. It passes requireTeacher (see accountLogin.ts) but the server
// always knows it is the Admin, never the Teacher.
// Never print or log a token or the secret.
import jwt from "jsonwebtoken";
import { env } from "../config/env";

/** One school day. */
export const TOKEN_LIFETIME = "8h";

const ALGORITHM = "HS256";

export type AccountRole = "teacher" | "admin";
/** Every kind of login token. Students are not in accountTables (they log in by School ID). */
export type TokenRole = AccountRole | "student";

/** How long Admin mode lasts (then the Admin opens it again from the Admin page). */
export const ADMIN_MODE_MINUTES = 30;

export interface TokenContent {
  accountId: string;
  tokenVersion: number;
  /** Teacher tokens made by "Open as Teacher" only: the admin behind it. */
  admin?: { id: string; tokenVersion: number };
}

export function makeToken(role: TokenRole, account: { id: string; tokenVersion: number }): string {
  return jwt.sign({ role, tv: account.tokenVersion }, env.jwtSecret, {
    algorithm: ALGORITHM,
    subject: account.id,
    expiresIn: TOKEN_LIFETIME,
  });
}

/** Returns the token's content, or null when it is wrong, expired, not HS256 or for another role. */
export function readToken(role: TokenRole, token: string): TokenContent | null {
  try {
    const content = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    if (typeof content !== "object" || content === null) return null;
    const { sub, role: tokenRole, tv, adm, atv } = content as {
      sub?: unknown;
      role?: unknown;
      tv?: unknown;
      adm?: unknown;
      atv?: unknown;
    };
    if (tokenRole !== role || typeof sub !== "string" || !sub || !Number.isInteger(tv)) return null;
    if (adm === undefined && atv === undefined) return { accountId: sub, tokenVersion: tv as number };
    // Admin mode: only on Teacher tokens, and both parts must be right.
    if (role !== "teacher" || typeof adm !== "string" || !adm || !Number.isInteger(atv)) return null;
    return { accountId: sub, tokenVersion: tv as number, admin: { id: adm, tokenVersion: atv as number } };
  } catch {
    return null;
  }
}

/** "Open as Teacher": a Teacher token for the Admin, 30 minutes. */
export function makeAdminModeToken(
  teacher: { id: string; tokenVersion: number },
  admin: { id: string; tokenVersion: number },
): string {
  return jwt.sign({ role: "teacher", tv: teacher.tokenVersion, adm: admin.id, atv: admin.tokenVersion }, env.jwtSecret, {
    algorithm: ALGORITHM,
    subject: teacher.id,
    expiresIn: `${ADMIN_MODE_MINUTES}m`,
  });
}

export const makeTeacherToken = (teacher: { id: string; tokenVersion: number }) => makeToken("teacher", teacher);
export const readTeacherToken = (token: string) => readToken("teacher", token);
export const makeAdminToken = (admin: { id: string; tokenVersion: number }) => makeToken("admin", admin);
export const readAdminToken = (token: string) => readToken("admin", token);
export const makeStudentToken = (student: { id: string; tokenVersion: number }) => makeToken("student", student);
export const readStudentToken = (token: string) => readToken("student", token);
