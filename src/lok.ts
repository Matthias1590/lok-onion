import cookieParser from "cookie-parser";
import { EncryptionManager } from "./encryption";
import { PageRenderer } from "./render";
import { SessionManager, type UserSessionBase } from "./session";
import { ServerSideFunctionRegistry, type ServerSideCallback } from "./ssf";
import express from "express";

export class Lok<TUserSession extends UserSessionBase> {
    private static instance: Lok<any> | null = null;

    private readonly app: express.Express;
    private readonly encryptionManager: EncryptionManager;
    private readonly sessionManager: SessionManager<TUserSession>;
    private readonly ssfRegistry: ServerSideFunctionRegistry<TUserSession>;
    private readonly pageRenderer: PageRenderer<TUserSession>;

    private constructor(app: express.Express, secret: string, createNewSession: () => TUserSession) {
        this.app = app;
        this.encryptionManager = new EncryptionManager(secret);
        this.sessionManager = new SessionManager<TUserSession>(this.encryptionManager, createNewSession);
        this.ssfRegistry = new ServerSideFunctionRegistry<TUserSession>(app, this.sessionManager, this.encryptionManager);
        this.pageRenderer = new PageRenderer<TUserSession>(this.sessionManager, app);
    }

    static initialize<TUserSession extends UserSessionBase>(secret: string, createNewSession: () => TUserSession): Lok<TUserSession> {
        if (!Lok.instance) {
            const app = express();
            app.use(cookieParser());
            app.use(express.urlencoded({ extended: true }));
            Lok.instance = new Lok(app, secret, createNewSession);
        }
        return Lok.instance;
    }

    static getInstance<TUserSession extends UserSessionBase>(): Lok<TUserSession> {
        if (!Lok.instance) {
            throw new Error("Lok is not initialized. Please call initialize() first.");
        }
        return Lok.instance;
    }

    listen(port: number, callback?: () => void) {
        this.app.listen(port, callback);
    }

    createSsf<TServerArguments = undefined, TResult = undefined>(handler: ServerSideCallback<TUserSession, TServerArguments, TResult>) {
        return this.ssfRegistry.create(handler);
    }

    route(path: string, component: (props: { userSession: TUserSession }) => JSX.Element) {
        this.pageRenderer.route(path, component);
    }

    /**
     * Prefer using the `route` method if you don't need access to the express request and response objects.
     * 
     * @param request 
     * @param response 
     * @param component 
     */
    renderPage(request: express.Request, response: express.Response, component: (props: { userSession: TUserSession }) => JSX.Element) {
        this.pageRenderer.renderPage(request, response, component);
    }
}
