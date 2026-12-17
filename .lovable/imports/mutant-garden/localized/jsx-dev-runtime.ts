import {jsx,jsxs} from "./jsx-runtime";
export {Fragment} from "./jsx-runtime";
export type { JSX } from "react/jsx-runtime";
export const jsxDEV: typeof import("react/jsx-dev-runtime").jsxDEV =
  (type,props,key,staticChildren) => (staticChildren ? jsxs : jsx)(type,props,key);
