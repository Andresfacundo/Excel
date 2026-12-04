-- Telefono de la persona, para armar el mensaje de cobro por WhatsApp. Opcional.
alter table public.people
  add column phone text check (char_length(phone) <= 40);

comment on column public.people.phone is
  'Telefono de la persona, para armar el mensaje de cobro por WhatsApp. Opcional.';
