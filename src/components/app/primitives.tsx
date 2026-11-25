/**
 * Sorted · the shared surfaces
 *
 * Everything behind the login is built from these. The implementations live in
 * `primitives/` (layout, feedback, figures, rows, data-viz, buttons, dialogs);
 * this barrel keeps `@/components/app/primitives` as the one import path, so
 * splitting the file never touched a caller.
 */

export * from "./primitives/buttons";
export * from "./primitives/data-viz";
export * from "./primitives/dialogs";
export * from "./primitives/feedback";
export * from "./primitives/figures";
export * from "./primitives/layout";
export * from "./primitives/rows";
