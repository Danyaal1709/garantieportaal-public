CREATE UNIQUE INDEX IF NOT EXISTS uniq_chat_appt_employee_slot
  ON public.chat_appointments (employee_id, appointment_date, appointment_time)
  WHERE status <> 'cancelled';