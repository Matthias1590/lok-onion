import type { EncryptionManager } from "./encryption";
import express from 'express';

class CookieManager<TUserSession extends UserSessionBase> {
    private readonly encryptionManager: EncryptionManager;

    constructor(encryptionManager: EncryptionManager) {
        this.encryptionManager = encryptionManager;
    }

    getSession(request: express.Request): TUserSession | null {
        const signed = request.cookies?.session;
        if (!signed) return null;
        const data = this.encryptionManager.verifyObject<TUserSession>(signed);
        if (!data) return null;
        return data;
    }

    setSession(response: express.Response, session: TUserSession): void {
        const token = this.encryptionManager.signObject(session);
        response.cookie('session', token, { httpOnly: true, secure: true, sameSite: 'strict' });
    }
}

export type SessionMessage = {
    type: "error" | "info";
    text: string;
};

export type UserSessionBase = {
    message?: SessionMessage | undefined;
};

export class SessionManager<TUserSession extends UserSessionBase> {
    private readonly cookieManager: CookieManager<TUserSession>;
    private readonly createNewSession: () => TUserSession;

    constructor(encryptionManager: EncryptionManager, createNewSession: () => TUserSession) {
        this.cookieManager = new CookieManager(encryptionManager);
        this.createNewSession = createNewSession;
    }

    getSession(request: express.Request): TUserSession {
        return this.cookieManager.getSession(request) || this.createNewSession();
    }

    setSession(response: express.Response, session: TUserSession): void {
        this.cookieManager.setSession(response, session);
    }
}
