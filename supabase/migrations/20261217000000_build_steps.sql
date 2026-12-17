-- Site v2 (17 Dec): numbered build steps at the top of each blueprint page.
-- Shape: {"en": [{"title": "...", "text": "...", "section": "application_code"}], "tr": [...], "_mt": ["tr"]}
-- ("section" is optional; "_mt" lists machine-translated languages, like title/summary/highlights).
-- Written by admins in the editor; the existing blueprints RLS (update for admins only) applies.
-- Steps are optional: publishing still depends only on the six sections.

alter table public.blueprints
  add column if not exists build_steps jsonb not null default '{}'::jsonb;

comment on column public.blueprints.build_steps is
  'Build steps per language: {en: [{title, text, section?}], tr: [...], _mt: ["tr"]}';
