import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useAccess } from '@domain/hooks/use-access';
import { Button } from './button';
import { EmptyState } from './empty-state';

interface NoOutletStateProps {
  /** Page title shown above the notice, e.g. "Monitoring Stok Fisik". */
  title: string;
}

/** Full-page notice for outlet-scoped pages when the tenant has no outlet yet. */
export const NoOutletState: React.FC<NoOutletStateProps> = ({ title }) => {
  const navigate = useNavigate();
  const { hasAccess } = useAccess();
  const canManageOutlets = hasAccess('outlet:read');

  return (
    <div className="space-y-6 pb-16 max-w-7xl mx-auto">
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-card">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card">
        <EmptyState
          icon={<Building2 className="w-10 h-10" />}
          title="Belum ada outlet"
          description={
            canManageOutlets
              ? 'Data di halaman ini dicatat per outlet (cabang). Buat outlet pertama Anda terlebih dahulu.'
              : 'Data di halaman ini dicatat per outlet (cabang). Hubungi pemilik atau admin usaha untuk membuat outlet.'
          }
          action={
            canManageOutlets ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Building2 className="w-4 h-4" />}
                onClick={() => navigate('/settings/outlets')}
              >
                Buat Outlet
              </Button>
            ) : undefined
          }
        />
      </div>
    </div>
  );
};
