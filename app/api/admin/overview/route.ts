import { adminRead } from '@/lib/admin/route';
import { CAN_READ } from '@/lib/admin/rbac';
import { getOverview } from '@/lib/admin/services';

export const dynamic = 'force-dynamic';

export async function GET() {
  return adminRead(CAN_READ, (a) => getOverview(a));
}
