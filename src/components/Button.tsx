import type { Child } from "lokjs/jsx-runtime";
import { ServerSideFunction } from "lokjs/ssf";
import type { UserSessionBase } from "lokjs/session";

export function Button<TUserSession extends UserSessionBase, TServerArguments>({
    onClickSsf,
    ssfArguments,
    disabled = false,
    children,
}: {
    onClickSsf: ServerSideFunction<TUserSession, TServerArguments, void>;
    ssfArguments: TServerArguments;
    disabled?: boolean;
    children?: Child | Child[];
}): JSX.Element {
    const formAction = onClickSsf.getCallEndpoint(ssfArguments);

    if (disabled) {
        return (
            <button disabled>
                {children}
            </button>
        );
    } else {
        return (
            <button formaction={formAction} type="submit">
                {children}
            </button>
        );
    }
}
