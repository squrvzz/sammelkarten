-- Defaults used by /cards (checklist) and /calculator. All editable in the app.
insert into public.settings (key, value) values
  ('series', '{"total": 30}'::jsonb),
  ('calculator', '{
    "students": 120,
    "packsPerStudent": 1,
    "cardsPerPack": 5,
    "cardsPerSheet": 9,
    "pricePerPack": 1.5,
    "sheetCost": 0.35,
    "tonerPerSheet": 0.12,
    "foilPerSheet": 0.2,
    "bagPerPack": 0.08,
    "oneTimeCosts": 25
  }'::jsonb)
on conflict (key) do nothing;
