import { ActionForm, FieldLabel, SubmitButton, adminInput } from '@/components/admin/action-form'
import { Field, PageHeader, card } from '@/components/admin/ui'
import { setStaffRole } from '@/lib/admin/ops-actions'
import { requirePage } from '@/lib/auth'

export default async function StaffPage() {
  const { supabase } = await requirePage()
  const { data, error } = await supabase.from('profiles').select('id, email, role').neq('role', 'customer').order('role')
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Staff" hint="First create the account in Supabase → Authentication → Add user, then give it a role here." />
      <ActionForm action={setStaffRole} resetOnSuccess className={`${card} flex flex-col gap-3`}>
        <Field id="email" name="email" label="Email" type="email" required />
        <FieldLabel label="Role" htmlFor="role">
          <select id="role" name="role" className={adminInput} defaultValue="packer">
            <option value="packer">Packer: view orders, mark packed/shipped</option>
            <option value="manager">Manager: orders, products, customers, reports</option>
            <option value="admin">Admin: everything</option>
            <option value="customer">Remove access</option>
          </select>
        </FieldLabel>
        <SubmitButton className="self-start">Save role</SubmitButton>
      </ActionForm>
      {error && <p className="text-sm text-destructive">Could not load: {error.message}</p>}
      <ul className="flex flex-col gap-2">
        {(data ?? []).map((p) => (
          <li key={p.id} className={`${card} flex justify-between gap-2 text-sm`}>
            <span className="truncate">{p.email}</span>
            <strong>{p.role}</strong>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Accounts given admin through app metadata in Supabase keep access until it is removed there too.</p>
    </div>
  )
}
