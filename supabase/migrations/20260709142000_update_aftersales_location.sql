INSERT INTO public.aftersales_settings (id, location_name, location_address)
VALUES (1, 'VOORBEELD Aftersales', 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad')
ON CONFLICT (id) DO UPDATE
SET
  location_name = EXCLUDED.location_name,
  location_address = EXCLUDED.location_address,
  updated_at = now();
