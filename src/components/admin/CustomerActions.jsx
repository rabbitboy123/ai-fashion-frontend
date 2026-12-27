import { useState } from 'react';
import adminService from '@/services/adminService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function CustomerActions({ customer, onSaved }) {
  const [action, setAction] = useState('');
  const [name, setName] = useState(customer.fullName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = customer.status === 'LOCKED';
  const statusLabel = locked ? 'Mở khóa' : 'Khóa tài khoản';
  const hasOrders = customer.orders.length > 0;

  const start = (next) => {
    setName(customer.fullName);
    setError('');
    setAction(next);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      let updated = null;
      if (action === 'edit') {
        updated = await adminService.updateCustomer(customer.id, name.trim());
      } else if (action === 'status') {
        updated = await adminService.setCustomerStatus(customer.id, locked ? 'ACTIVE' : 'LOCKED');
      } else {
        await adminService.deleteCustomer(customer.id);
      }
      setAction('');
      onSaved(customer.id, updated);
    } catch (err) {
      setError(err?.response?.data?.message || 'Chưa lưu được thay đổi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="mt-4 space-y-3">
    <p className="text-sm">Trạng thái: {locked ? 'Đã khóa' : 'Đang hoạt động'}</p>
    {action ? <form onSubmit={submit} className="space-y-3 rounded-lg border p-3">
      {action === 'edit' ? <label className="block text-sm">Họ và tên
        <Input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </label> : <p className="text-sm">
        {action === 'delete' ? 'Xóa tài khoản và dữ liệu cá nhân của' : statusLabel + ' cho'} <strong>{customer.email}</strong>?
      </p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || (action === 'edit' && !name.trim())}>{busy ? 'Đang lưu…' : 'Xác nhận'}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => start('')}>Hủy</Button>
      </div>
    </form> : <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => start('edit')}>Sửa hồ sơ</Button>
      <Button variant="outline" onClick={() => start('status')}>{statusLabel}</Button>
      <Button variant="outline" disabled={hasOrders} onClick={() => start('delete')}>Xóa tài khoản</Button>
      {hasOrders && <p className="w-full text-xs text-[#71717A]">Khách đã có đơn hàng. Bạn có thể khóa tài khoản để giữ lịch sử mua.</p>}
    </div>}
  </div>;
}
