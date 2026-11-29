import AdminUsersClient from '@/components/AdminUsersClient';

export const dynamic = 'force-dynamic';

export default function AdminUsersPage() {
  return (
    <div className="p-8">
      <AdminUsersClient />
    </div>
  );
}
