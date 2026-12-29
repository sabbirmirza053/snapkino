-- Fixes (29 Dec 2026): colour lines on cancel, duplicate TrxID, shipping unverified payments.
-- Run once in the Supabase SQL editor (safe to run again).
-- If you later re-run upgrade.sql or fix-orders.sql, run this file again after them.
begin;

-- One order can now hold two colours of the same size, so add them up before restocking.
create or replace function public.cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_order record;
begin
  if coalesce(public.staff_role(), '') not in ('admin','manager') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select id, status, stock_restored, coupon_code into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if v_order.status = 'delivered' then
    raise exception 'DELIVERED_CANNOT_CANCEL' using errcode = 'P0001';
  end if;
  if not v_order.stock_restored then
    update public.coupons set used_count = greatest(used_count - 1, 0) where code = v_order.coupon_code;
    update public.product_variants v set stock = v.stock + i.quantity
      from (select product_id, size, sum(quantity)::int as quantity
              from public.order_items where order_id = p_order_id group by product_id, size) i
      where i.product_id = v.product_id and i.size = v.size;
  end if;
  update public.orders set status = 'cancelled', stock_restored = true, updated_at = now() where id = p_order_id;
end $$;

create or replace function public.guard_order()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.payment_method = 'cod' and exists (select 1 from public.blocked_phones b where b.phone = new.phone) then
      raise exception 'PHONE_BLOCKED' using errcode = 'P0001';
    end if;
    if new.trx_id is not null then
      -- The lock makes a second order with the same TrxID wait for the first one.
      perform pg_advisory_xact_lock(hashtext(new.payment_method || ':' || new.trx_id));
      if exists (select 1 from public.orders o where o.trx_id = new.trx_id
                 and o.payment_method = new.payment_method and o.payment_status <> 'rejected') then
        raise exception 'TRX_DUPLICATE' using errcode = 'P0001';
      end if;
    end if;
    return new;
  end if;

  -- A rejected order cannot take back a TrxID that another order now uses,
  -- and the same TrxID can never be verified twice.
  if new.trx_id is not null and new.payment_status <> old.payment_status
     and (old.payment_status = 'rejected' or new.payment_status = 'verified') then
    perform pg_advisory_xact_lock(hashtext(new.payment_method || ':' || new.trx_id));
    if exists (select 1 from public.orders o where o.id <> new.id and o.trx_id = new.trx_id
               and o.payment_method = new.payment_method
               and (o.payment_status = 'verified'
                    or (old.payment_status = 'rejected' and o.payment_status <> 'rejected'))) then
      raise exception 'TRX_DUPLICATE' using errcode = 'P0001';
    end if;
  end if;

  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened. Create a new order instead.';
  end if;
  if new.status = 'cancelled' and not new.stock_restored then
    raise exception 'Cancel through the Cancel action so that stock is returned.';
  end if;
  if old.status = 'delivered' and new.status = 'cancelled' then
    raise exception 'DELIVERED_CANNOT_CANCEL' using errcode = 'P0001';
  end if;
  if new.payment_status = 'rejected' and new.status <> old.status
    and new.status in ('payment_verified','packed','shipped','delivered') then
    raise exception 'PAYMENT_REJECTED' using errcode = 'P0001';
  end if;
  -- Prepaid orders may be packed, but not leave the shop before the money is verified.
  if new.payment_method <> 'cod' and new.payment_status <> 'verified' and new.status <> old.status
    and new.status in ('payment_verified','shipped','delivered') then
    raise exception 'PAYMENT_NOT_VERIFIED' using errcode = 'P0001';
  end if;
  if public.staff_role() = 'packer' then
    if (to_jsonb(new) - array['status','courier_name','courier_tracking_id','tracking_note','updated_at'])
       <> (to_jsonb(old) - array['status','courier_name','courier_tracking_id','tracking_note','updated_at'])
       or (new.status <> old.status and new.status not in ('packed','shipped')) then
      raise exception 'Packers can only mark orders Packed or Shipped and add courier details.';
    end if;
  end if;
  return new;
end $$;

notify pgrst, 'reload schema';
commit;
