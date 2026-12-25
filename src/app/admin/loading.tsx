import { AdminSkeleton } from "@/components/admin/AdminSkeleton";

/** Shown the moment an admin link is clicked; the shell's own <Suspense> only covers full page loads. */
export default function AdminLoading() {
  return <AdminSkeleton />;
}
