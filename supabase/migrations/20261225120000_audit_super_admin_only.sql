-- The audit log is Super Admin only. Finance / Verifier loses read access through the data API too.
drop policy "audit: super admin or finance" on public.audit_logs;
create policy "audit: super admin" on public.audit_logs for select to authenticated
  using ((select private.has_role('super_admin')));
