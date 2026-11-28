# niramaya-web

Doctor dashboard: live desk, patient chart, consult, prescription editor, assistant.

Part of the Niramaya capstone. Decision support only, synthetic data only. Workspace rules and skills live in niramaya-docs.

## Stack
Next.js 14 (App Router), React 18, TypeScript, Tailwind 3, GSAP for the landing page, Geist and Bricolage Grotesque for type.

## Design
The look is the "Sorted" design system, carried over as is: tokens in `src/app/tokens.css`, the Tailwind preset in `tailwind.preset.js`, shared surfaces in `src/components/app`, shadcn style primitives in `src/components/shadcn`. No hex values live in components, everything resolves through the tokens. Red and amber only ever mean clinical risk. Draft is a dashed chip, Confirmed a solid one, Unknown a dash.

## Run
```
pnpm install
pnpm dev          # http://localhost:3000, /api is proxied to API_URL (default http://localhost:8000)
pnpm build && pnpm start
pnpm lint
```
The API runs from niramaya-api (`docker compose up`). Copy `.env.local.example` to `.env.local` if you need to change `API_URL`.

Keys: `Cmd/Ctrl K` palette, `?` shortcut sheet, `g` then `d`, `p`, `c`, `a` to jump, `n` notifications, `u` undo.
