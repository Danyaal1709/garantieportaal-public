-- Use first names only for admin/employee display names.
-- Keep existing claim and appointment assignments in sync because several flows
-- match claims.assigned_to against employees.name.

UPDATE public.employees
SET name = CASE lower(email)
  WHEN 'medewerker1@example.com' THEN 'Medewerker Een'
  WHEN 'medewerker2@example.com' THEN 'Medewerker Twee'
  WHEN 'medewerker3@example.com' THEN 'Medewerker Drie'
  ELSE name
END,
updated_at = now()
WHERE lower(email) IN ('medewerker1@example.com', 'medewerker2@example.com', 'medewerker3@example.com');

UPDATE public.claims
SET assigned_to = CASE assigned_to
  WHEN 'Medewerker Een' THEN 'Medewerker Een'
  WHEN 'Medewerker Twee' THEN 'Medewerker Twee'
  WHEN 'Medewerker Drie' THEN 'Medewerker Drie'
  ELSE assigned_to
END
WHERE assigned_to IN ('Medewerker Een', 'Medewerker Twee', 'Medewerker Drie');

UPDATE public.chat_appointments
SET employee_name = CASE employee_name
  WHEN 'Medewerker Een' THEN 'Medewerker Een'
  WHEN 'Medewerker Twee' THEN 'Medewerker Twee'
  WHEN 'Medewerker Drie' THEN 'Medewerker Drie'
  ELSE employee_name
END,
updated_at = now()
WHERE employee_name IN ('Medewerker Een', 'Medewerker Twee', 'Medewerker Drie');

UPDATE public.aftersales_appointments
SET employee_name = CASE employee_name
  WHEN 'Medewerker Een' THEN 'Medewerker Een'
  WHEN 'Medewerker Twee' THEN 'Medewerker Twee'
  WHEN 'Medewerker Drie' THEN 'Medewerker Drie'
  ELSE employee_name
END,
updated_at = now()
WHERE employee_name IN ('Medewerker Een', 'Medewerker Twee', 'Medewerker Drie');
