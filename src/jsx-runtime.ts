export type Child =
  | VNode
  | string
  | number
  | boolean
  | null
  | undefined;

export type VNode = {
  type: string | Function | symbol;
  props: {
    children?: Child | Child[];
    [key: string]: any;
  };
  key: any;
};

function normalizeChildren(children: any): any {
  if (Array.isArray(children)) {
    return children.flat().filter(c => c !== false && c !== true && c != null);
  }

  if (children === false || children === true || children == null) {
    return undefined;
  }

  return children;
}

export function jsx(type: any, props: any, key?: any): VNode {
  props = props ?? {};

  const { children, ...rest } = props;

  return {
    type,
    key: key ?? null,
    props: {
      ...rest,
      children: normalizeChildren(children),
    },
  };
}

export const jsxs = jsx;

export const Fragment = Symbol("Fragment");

declare global {
  namespace JSX {
    interface Element {}
    interface IntrinsicElements {
      // TODO: This is a hack, we should at least define some basic html elements here
      [elemName: string]: any
    }
  }
}
