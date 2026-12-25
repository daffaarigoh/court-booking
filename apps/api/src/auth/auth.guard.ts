import {
  createParamDecorator, ForbiddenException, Injectable, SetMetadata, UnauthorizedException,
  type CanActivate, type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { AuthService, SESSION_COOKIE, type SessionUser } from "./auth.service.js";

type SignedRequest = Request & { user?: SessionUser };

const PUBLIC = "public";
const OWNER = "owner";
/** Every endpoint needs a signed-in user unless it is marked with this. */
export const Public = () => SetMetadata(PUBLIC, true);
export const OwnerOnly = () => SetMetadata(OWNER, true);
/** Opens one endpoint of an owner controller to every signed-in user. */
export const AnyUser = () => SetMetadata(OWNER, false);

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<SignedRequest>().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<SignedRequest>();
    const user = await this.auth.userFromToken(request.cookies?.[SESSION_COOKIE]);
    if (!user) throw new UnauthorizedException("Silakan masuk dulu.");
    if (this.reflector.getAllAndOverride<boolean>(OWNER, targets) && user.role !== "owner") {
      throw new ForbiddenException("Halaman ini khusus pemilik tempat.");
    }
    request.user = user;
    return true;
  }
}
