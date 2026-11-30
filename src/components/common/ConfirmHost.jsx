import { useTranslation } from 'react-i18next';
import useConfirmStore from '@/store/confirmStore';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog';

// Renders the dialog requested through confirmDialog(). Mounted once at the
// router root. Closing it any other way (Escape, ✕, backdrop) counts as Cancel.
export default function ConfirmHost() {
  const { t } = useTranslation('common');
  const request = useConfirmStore((s) => s.request);
  const answer = useConfirmStore((s) => s.answer);

  return (
    <Dialog open={!!request} onOpenChange={(open) => { if (!open) answer(false); }}>
      {request && (
        <DialogContent>
          <DialogTitle className="text-[15px] font-semibold leading-relaxed tracking-normal">{request.message}</DialogTitle>
          <DialogFooter>
            <Button variant="outline" onClick={() => answer(false)}>
              {t('confirmDialog.cancel')}
            </Button>
            <Button variant={request.destructive ? 'destructive' : 'default'} onClick={() => answer(true)} autoFocus>
              {request.confirmLabel || t('confirmDialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
