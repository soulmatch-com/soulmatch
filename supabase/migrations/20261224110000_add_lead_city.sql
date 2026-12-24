ALTER TABLE public.leads ADD COLUMN city TEXT;

ALTER TABLE public.leads ADD CONSTRAINT leads_city_check
  CHECK (city IS NULL OR char_length(btrim(city)) BETWEEN 1 AND 150);
