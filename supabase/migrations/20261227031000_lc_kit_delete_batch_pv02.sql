-- John 27 Dec 2026: "Ek batch galti se ban gaya tha ye delete kar do". Applied as lc_kit_delete_batch_pv02: B261226-PV-02
-- (10 PVC kits, 26 Dec 22:58 IST, no note, never sent, nothing sold/assigned/activated) copied to lc_backup_kit_batches, then
-- its moves, items, nfc_cards, kits and batch row removed. B261226-PV-01 untouched.
create table if not exists lc_backup_kit_batches (id bigserial primary key, batch_no text, at timestamptz not null default now(), data jsonb not null);
