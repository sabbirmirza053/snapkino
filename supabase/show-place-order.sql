-- Read only. Send the result back to finish the per-size discount.
select pg_get_functiondef(oid) from pg_proc where proname = 'place_order';
