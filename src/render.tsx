import type { Express } from "express-serve-static-core";
import { Fragment } from "./jsx-runtime"
import express from 'express';
import type { SessionManager, UserSessionBase } from "./session";

function renderToString(vnode: any): string {
  if (vnode == null || vnode === false || vnode === true) {
    return ""
  }

  if (typeof vnode === "string" || typeof vnode === "number") {
    return String(vnode)
  }

  if (typeof vnode.type === "function") {
    return renderToString(vnode.type(vnode.props))
  }

  if (vnode.type === Fragment) {
    return renderChildren(vnode.props.children)
  }

  const { children, ...props } = vnode.props || {};

  const attrs = Object.entries(props)
    .map(([k, v]) => ` ${k}="${String(v)}"`)
    .join("")

  return `<${vnode.type}${attrs}>${renderChildren(children)}</${vnode.type}>`
}

function renderChildren(children: any): string {
  if (Array.isArray(children)) {
    return children.map(renderToString).join("")
  }
  return renderToString(children)
}

let rendering = false;

export function isRendering(): boolean {
  return rendering;
}

/**
 * Renders a page by calling the provided Page component with the state for the current request, and sending the resulting HTML as the response.
 */
export class PageRenderer<TUserSession extends UserSessionBase> {
  private readonly sessionManager: SessionManager<TUserSession>;
  private readonly app: Express;

  constructor(sessionManager: SessionManager<TUserSession>, app: Express) {
    this.sessionManager = sessionManager;
    this.app = app;
  }

  /**
   * Renders a page by calling the provided Page component with the state for
   * the current request, and sending the resulting HTML as the response.
   * Preferably, use the `route` method instead of calling this directly, this
   * method is exposed for cases where you want to do some custom handling in
   * the route handler, but still want to render a page using the provided Page component.
   *
   * @param request The Express request object
   * @param response The Express response object
   * @param Page The page component to render, will be called with the state for the current request
   */
  renderPage(
    request: express.Request,
    response: express.Response,
    Page: (props: { userSession: TUserSession }) => JSX.Element
  ): void {
    rendering = true;
    try {
      const session = this.sessionManager.getSession(request);
      response.send(renderToString(
        <>
          <style>
            .fadeout {"{"}
              animation: fadeout 1s forwards;
            {"}"}

            @keyframes fadeout {"{"}
              0% {"{"}
                opacity: 1;
              {"}"}
              80% {"{"}
                opacity: 1;
              {"}"}
              100% {"{"}
                opacity: 0;
                display: none;
              {"}"}
            {"}"}
          </style>
          <form method="POST">
            <Page userSession={session} />
          </form>
        </>
      ));
    } finally {
      rendering = false;
    }
  }

  /**
   * Registers a route for the given path that renders the provided Page component.
   *
   * @param path The path to register the route for
   * @param Page The page component to render for this route
   */
  route(path: string, Page: (props: { userSession: TUserSession }) => JSX.Element): void {
    this.app.get(path, (req, res) => this.renderPage(req, res, Page));
  }
}
