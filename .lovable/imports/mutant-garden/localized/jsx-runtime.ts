// Localize display strings only. Game data, keys, form values and component props stay intact.
import { jsx as render, jsxs as renderMany } from "react/jsx-runtime";
import { t } from "../language";
export { Fragment } from "react/jsx-runtime";

function display(value: unknown): unknown {
  if (typeof value === "string") return t(value);
  return Array.isArray(value) ? value.map(display) : value;
}
function localized(factory: typeof render) {
  return ((type, props, key) => {
    if (typeof type === "string" && props && typeof props === "object" && type !== "option") {
      const out: Record<string, unknown> = { ...props };
      if (out["translate"] !== "no" && "children" in out)
        out["children"] = display(out["children"]);
      for (const attr of ["aria-label", "placeholder", "title", "alt"]) {
        const text = out[attr];
        if (typeof text === "string") out[attr] = t(text);
      }
      return factory(type, out, key);
    }
    return factory(type, props, key);
  }) as typeof render;
}
export const jsx = localized(render);
export const jsxs = localized(renderMany);
export type { JSX } from "react/jsx-runtime";
