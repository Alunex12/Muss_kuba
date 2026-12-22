-- Documents keep their full shape in JSONB. The columns beside them are only what we filter on.
CREATE TABLE IF NOT EXISTS catalog_meta (
  only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  version  text NOT NULL
);

CREATE TABLE IF NOT EXISTS ingredients (
  id  text PRIMARY KEY,
  doc jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS recipes (
  id      text PRIMARY KEY,
  minutes integer NOT NULL CHECK (minutes > 0),
  cuisine text NOT NULL,
  doc     jsonb NOT NULL
);

-- The inverted index behind suggestions: ingredient -> recipes.
CREATE TABLE IF NOT EXISTS recipe_lines (
  recipe_id     text NOT NULL REFERENCES recipes ON DELETE CASCADE,
  ingredient_id text NOT NULL REFERENCES ingredients,
  role          text NOT NULL CHECK (role IN ('core', 'support', 'optional')),
  PRIMARY KEY (recipe_id, ingredient_id)
);
CREATE INDEX IF NOT EXISTS recipe_lines_by_ingredient ON recipe_lines (ingredient_id, role, recipe_id);

CREATE TABLE IF NOT EXISTS substitutions (
  id     text PRIMARY KEY,
  for_id text NOT NULL REFERENCES ingredients,
  doc    jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS device_state (
  device_id  uuid PRIMARY KEY REFERENCES devices ON DELETE CASCADE,
  updated_at bigint NOT NULL,
  state      jsonb NOT NULL
);
