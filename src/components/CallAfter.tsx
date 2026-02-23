import { ServerSideFunction } from "lokjs/ssf";
import type { UserSessionBase } from "lokjs/session";

export function CallAfter<TUserSession extends UserSessionBase, TServerArguments>({
    seconds,
    ssf,
    ssfArguments,
}: {
    seconds: number;
    ssf: ServerSideFunction<TUserSession, TServerArguments, void>;
    ssfArguments: TServerArguments;
}): JSX.Element {
    const formAction = ssf.getCallEndpoint(ssfArguments);

    return (
        <meta http-equiv="refresh" content={`${seconds};url=${formAction}`} />
    );
}
