import express from 'express';
import type { EncryptionManager } from './encryption';
import type { SessionManager, SessionMessage, UserSessionBase } from './session';
import { isRendering } from './render';

export type ServerSideCallback<TUserSession extends UserSessionBase, TServerArguments, TResult> = ({}: {
    userSession: TUserSession;
    userArguments: any;
    response: express.Response;
    serverArguments: TServerArguments;
}) => Promise<ServerSideCallbackResult<TResult>>;

export type ServerSideCallbackResult<TResult> = {
    setSession: boolean;
} & ({
    type: "value";
    value: TResult;
} | {
    type: "redirect";
    url: string;
    message: SessionMessage | undefined;
});

export function value<TResult>(value: TResult, setSession: boolean = true): ServerSideCallbackResult<TResult> {
    return { type: "value", value, setSession };
}

export function redirect(url: string, setSession: boolean = true, message?: SessionMessage): ServerSideCallbackResult<never> {
    return { type: "redirect", url, setSession, message };
}

export class ServerSideFunctionRegistry<TUserSession extends UserSessionBase> {
    private readonly ssfMap: Map<number, ServerSideCallback<TUserSession, any, any>> = new Map();
    private readonly encryptionManager: EncryptionManager;
    private nextId: number = 0;

    constructor(app: express.Express, sessionManager: SessionManager<TUserSession>, encryptionManager: EncryptionManager) {
        this.encryptionManager = encryptionManager;

        const handler = async (req: express.Request, res: express.Response) => {
            const callData = req.query.call as string;
            if (!callData) {
                res.status(400).send("Missing call data");
                return;
            }

            let call;
            let callVerified = false;
            try {
                call = encryptionManager.verifyObject<{ id: number, serverArguments?: any }>(callData);
                callVerified = true;
            } catch (e) {
            }
            if (!call || !callVerified) {
                res.status(400).send("Invalid call data");
                return;
            }

            const ssf = this.get(call.id);
            if (!ssf) {
                res.status(404).send("Server-side function not found");
                return;
            }

            let userArguments = {};
            if (req.body && typeof req.body === 'object') {
                userArguments = req.body;
            }

            let userSession = sessionManager.getSession(req);
            const previousSession = sessionManager.getSession(req);
            try {
                const result = await ssf({ userSession, userArguments, response: res, serverArguments: call.serverArguments });
                if (!result.setSession) {
                    userSession = previousSession;
                }
                if (result.type === "redirect") {
                    userSession.message = result.message;
                }
                sessionManager.setSession(res, userSession);
                switch (result.type) {
                    case "value":
                        res.json(result.value);
                        break;
                    case "redirect":
                        res.redirect(result.url);
                        break;
                }
            } catch (e) {
                res.status(500).send("Error executing server-side function");
            }

            if (!res.headersSent) {
                res.status(204).send();
            }
        };

        app.get('/__lok_ssf__', handler);
        app.post('/__lok_ssf__', handler);
    }

    create<TServerArguments, TResult>(ssf: ServerSideCallback<TUserSession, TServerArguments, TResult>): ServerSideFunction<TUserSession, TServerArguments, TResult> {
        return new ServerSideFunction<TUserSession, TServerArguments, TResult>(this.encryptionManager, this, ssf);
    }

    register<TServerArguments, TResult>(ssf: ServerSideCallback<TUserSession, TServerArguments, TResult>): number {
        if (isRendering()) {
            throw new Error("Server-side functions should be registered once at application startup, not during rendering");
        }

        const id = this.nextId++;
        this.ssfMap.set(id, ssf);
        return id;
    }

    private get(id: number): ServerSideCallback<TUserSession, any, any> | undefined {
        return this.ssfMap.get(id);
    }
}

export class ServerSideFunction<TUserSession extends UserSessionBase, TServerArguments, TReturn> {
    private readonly encryptionManager: EncryptionManager;
    private readonly ssf: ServerSideCallback<TUserSession, TServerArguments, TReturn>;
    private readonly id: number;

    constructor(encryptionManager: EncryptionManager, ssfRegistry: ServerSideFunctionRegistry<TUserSession>, ssf: ServerSideCallback<TUserSession, TServerArguments, TReturn>) {
        this.encryptionManager = encryptionManager;
        this.ssf = ssf;
        this.id = this.register(ssfRegistry);
    }

    private register(ssfRegistry: ServerSideFunctionRegistry<TUserSession>): number {
        return ssfRegistry.register(this.ssf);
    }

    getCallEndpoint(serverArguments?: TServerArguments): string {
        return `/__lok_ssf__?call=${this.encryptionManager.signObject({ id: this.id, serverArguments })}`;
    }
}
