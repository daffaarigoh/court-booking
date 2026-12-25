import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { and, eq, gt } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../db/client.js";
import { InjectDb } from "../db/db.module.js";
import { sessions, users } from "../db/schema.js";
import { checkPassword, hashPassword } from "./passwords.js";

export const SESSION_COOKIE = "session";
export const SESSION_DAYS = 14;

const publicUser = { id: users.id, name: users.name, email: users.email, role: users.role };
export type SessionUser = { id: string; name: string; email: string; role: "renter" | "owner" };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
// Checked when the email is unknown, so both cases take the same time.
const decoy = hashPassword(randomBytes(16).toString("hex"));

@Injectable()
export class AuthService {
  constructor(@InjectDb() private readonly db: Db) {}

  async register(name: string, email: string, password: string) {
    const [user] = await this.db.insert(users)
      .values({ name, email, passwordHash: await hashPassword(password) })
      .onConflictDoNothing()
      .returning(publicUser);
    if (!user) throw new ConflictException("Email ini sudah terdaftar.");
    return user;
  }

  async login(email: string, password: string): Promise<SessionUser> {
    const [found] = await this.db.select({ ...publicUser, passwordHash: users.passwordHash })
      .from(users).where(eq(users.email, email));
    const valid = await checkPassword(password, found?.passwordHash ?? await decoy);
    if (!found || !valid) throw new UnauthorizedException("Email atau kata sandi salah.");
    const { passwordHash: _, ...user } = found;
    return user;
  }

  async changePassword(userId: string, current: string, password: string) {
    const [found] = await this.db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId));
    if (!found || !await checkPassword(current, found.passwordHash)) throw new BadRequestException("Kata sandi lama salah.");
    const passwordHash = await hashPassword(password);
    await this.db.transaction(async tx => {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
      await tx.delete(sessions).where(eq(sessions.userId, userId));
    });
  }

  async startSession(userId: string) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await this.db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
    return { token, expiresAt };
  }

  async endSession(token: string | undefined) {
    if (token) await this.db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }

  async userFromToken(token: string | undefined): Promise<SessionUser | undefined> {
    if (!token) return undefined;
    const [user] = await this.db.select(publicUser).from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
    return user;
  }
}
