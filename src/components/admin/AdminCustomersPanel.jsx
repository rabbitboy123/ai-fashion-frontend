import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, Search, UserPlus, Users } from 'lucide-react';
import CustomerActions from './CustomerActions';
import adminService from '@/services/adminService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/utils/formatCurrency';

const formatDate = (value) => value ? new Date(value).toLocaleDateString('vi-VN') : '—';

export default function AdminCustomersPanel() {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdEmail, setCreatedEmail] = useState('');

  useEffect(() => {
    let current = true;
    adminService.getCustomers({ query, page, size: 20 })
      .then((data) => { if (current) { setResult(data); setListError(''); } })
      .catch((err) => { if (current) { setResult(null); setListError(err?.response?.data?.message || 'Không thể tải danh sách khách hàng.'); } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [query, page, reloadKey]);

  const detailRequest = useRef(0);
  const closeDetail = () => {
    detailRequest.current++;
    setSelected(null);
    setDetailLoading(false);
    setError('');
  };

  const search = (event) => {
    event.preventDefault();
    if (page !== 0 || query !== searchInput.trim()) {
      setLoading(true);
      setResult(null);
      setListError('');
    } else if (listError) {
      setLoading(true);
      setResult(null);
      setListError('');
      setReloadKey((current) => current + 1);
    }
    closeDetail();
    setPage(0);
    setQuery(searchInput.trim());
  };

  const openCustomer = async (id) => {
    const request = ++detailRequest.current;
    setDetailLoading(true);
    setSelected(null);
    setError('');
    try {
      const customer = await adminService.getCustomerById(id);
      if (request === detailRequest.current) setSelected(customer);
    } catch (err) {
      if (request === detailRequest.current) setError(err?.response?.data?.message || 'Không thể mở chi tiết khách hàng.');
    } finally {
      if (request === detailRequest.current) setDetailLoading(false);
    }
  };

  const createCustomer = async (event) => {
    event.preventDefault();
    if (creating) return;
    const form = new FormData(event.currentTarget);
    const fullName = form.get('fullName').trim();
    const email = form.get('email').trim();
    if (!fullName) {
      setCreateError('Vui lòng nhập họ và tên.');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const customer = await adminService.createCustomer({ fullName, email });
      closeDetail();
      setSelected(customer);
      setCreatedEmail(customer.email);
      setSearchInput(customer.email);
      setQuery(customer.email);
      setPage(0);
      setLoading(true);
      setResult(null);
      setListError('');
      setReloadKey((key) => key + 1);
      setShowCreate(false);
    } catch (err) {
      setCreateError(err?.response?.data?.message || 'Không thể tạo tài khoản. Vui lòng thử lại.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="space-y-5" aria-label="Quản lý khách hàng">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl text-[#121212]">Khách hàng đã đăng ký</h2>
          <p className="text-sm text-[#71717A]">Tìm theo tên hoặc email, xem số đơn và lịch sử mua hàng.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {result && !listError && <span className="text-sm text-[#71717A]">{result.totalElements} khách hàng</span>}
          {!showCreate && <Button onClick={() => { setCreateError(''); setCreatedEmail(''); setShowCreate(true); }}>
            <UserPlus className="size-4" /> Tạo khách
          </Button>}
        </div>
      </div>

      {showCreate && <form onSubmit={createCustomer} aria-label="Tạo khách hàng" className="max-w-lg space-y-3 rounded-xl border bg-white p-4">
        <label className="block space-y-1 text-sm">
          <span>Họ và tên</span>
          <Input name="fullName" autoComplete="off" maxLength={100} required disabled={creating} />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Email đăng nhập</span>
          <Input name="email" type="email" autoComplete="off" maxLength={150} required disabled={creating} />
        </label>
        <p className="text-sm text-[#71717A]">Khách vào Quên mật khẩu và dùng email này để nhận mã đặt mật khẩu lần đầu.</p>
        {createError && <p role="alert" className="text-sm text-red-700">{createError}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={creating}>{creating ? 'Đang tạo…' : 'Tạo tài khoản'}</Button>
          <Button type="button" variant="outline" disabled={creating} onClick={() => setShowCreate(false)}>Hủy</Button>
        </div>
      </form>}
      {createdEmail && <p role="status" className="break-words rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
        Đã tạo tài khoản {createdEmail}. Hướng dẫn khách vào Quên mật khẩu để yêu cầu mã.
      </p>}

      <form onSubmit={search} className="flex max-w-lg gap-2">
        <Input aria-label="Tìm khách hàng" placeholder="Tên hoặc email khách hàng" value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)} className="bg-white" />
        <Button type="submit" disabled={loading}><Search className="size-4" /> Tìm</Button>
      </form>

      {listError && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <AlertCircle className="size-4 shrink-0" /><span className="flex-1">{listError}</span>
        <Button variant="outline" size="sm" onClick={() => { setLoading(true); setResult(null); setListError(''); setReloadKey((current) => current + 1); }}>Thử lại</Button>
      </div>}
      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="size-4" />{error}</div>}

      {!listError && <div className="space-y-3 sm:hidden">
        {loading ? <div className="rounded-xl border bg-white py-10 text-center"><Loader2 className="mx-auto size-5 animate-spin" /></div>
          : (result?.content?.length ?? 0) === 0 ? <div className="rounded-xl border bg-white p-6 text-center text-sm text-[#71717A]">Không tìm thấy khách hàng.</div>
            : result.content.map((customer) => <article key={customer.id} className="space-y-3 rounded-xl border border-[#E4E4E7] bg-white p-4">
              <div><h3 className="font-medium">{customer.fullName}</h3><p className="break-all text-sm text-[#71717A]">{customer.email}</p></div>
              <div className="flex items-center justify-between text-xs text-[#71717A]"><span>{customer.orderCount} đơn hàng</span><span>{formatDate(customer.createdAt)}</span></div>
              <Button variant="outline" size="sm" className="w-full" onClick={() => openCustomer(customer.id)}>Xem chi tiết</Button>
            </article>)}
      </div>}
      {!listError && <div className="hidden overflow-x-auto rounded-xl border border-[#E4E4E7] bg-white sm:block">
        <Table>
          <TableHeader><TableRow><TableHead>Khách hàng</TableHead><TableHead>Email</TableHead><TableHead>Số đơn</TableHead><TableHead>Ngày đăng ký</TableHead><TableHead className="text-right">Chi tiết</TableHead></TableRow></TableHeader>
          <TableBody>
            {loading ? <TableRow><TableCell colSpan={5} className="py-10 text-center"><Loader2 className="mx-auto size-5 animate-spin" /></TableCell></TableRow>
              : (result?.content?.length ?? 0) === 0 ? <TableRow><TableCell colSpan={5} className="py-10 text-center text-[#71717A]"><Users className="mx-auto mb-2 size-5" />Không tìm thấy khách hàng.</TableCell></TableRow>
                : result.content.map((customer) => <TableRow key={customer.id}>
                  <TableCell className="font-medium">{customer.fullName}</TableCell>
                  <TableCell>{customer.email}</TableCell>
                  <TableCell>{customer.orderCount}</TableCell>
                  <TableCell>{formatDate(customer.createdAt)}</TableCell>
                  <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => openCustomer(customer.id)}>Xem</Button></TableCell>
                </TableRow>)}
          </TableBody>
        </Table>
      </div>}

      {result && !listError && <div className="flex items-center justify-end gap-3 text-sm text-[#71717A]">
        <span>Trang {page + 1} / {Math.max(result?.totalPages ?? 1, 1)}</span>
        <Button variant="outline" size="icon" aria-label="Trang trước" disabled={page === 0 || loading} onClick={() => { setLoading(true); setResult(null); closeDetail(); setPage(page - 1); }}><ChevronLeft className="size-4" /></Button>
        <Button variant="outline" size="icon" aria-label="Trang sau" disabled={(result?.last ?? true) || loading} onClick={() => { setLoading(true); setResult(null); closeDetail(); setPage(page + 1); }}><ChevronRight className="size-4" /></Button>
      </div>}

      {detailLoading && <p className="flex items-center gap-2 text-sm text-[#71717A]"><Loader2 className="size-4 animate-spin" />Đang tải chi tiết...</p>}
      {selected && <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h3 className="font-serif text-xl">{selected.fullName}</h3><p className="text-sm text-[#71717A]">{selected.email}</p></div>
          <Button variant="outline" size="sm" onClick={closeDetail}>Đóng</Button>
        </div>
        {selected.status && <CustomerActions key={selected.id} customer={selected} onSaved={(id, updated) => {
          setSelected((current) => current?.id === id ? updated : current);
          if (!updated && result?.content.length === 1 && page > 0) {
            setPage(page - 1);
          } else {
            setReloadKey((key) => key + 1);
          }
        }} />}
        <h4 className="mt-5 text-sm font-semibold">Lịch sử đơn hàng ({selected.orders?.length ?? 0})</h4>
        {(selected.orders?.length ?? 0) === 0 ? <p className="mt-2 text-sm text-[#71717A]">Khách chưa có đơn hàng.</p>
          : <div className="mt-2 max-h-64 overflow-auto"><Table><TableHeader><TableRow><TableHead>Mã đơn</TableHead><TableHead>Ngày đặt</TableHead><TableHead>Trạng thái</TableHead><TableHead className="text-right">Tổng tiền</TableHead></TableRow></TableHeader><TableBody>
            {selected.orders.map((order) => <TableRow key={order.id}><TableCell>{order.orderCode || `#${order.id}`}</TableCell><TableCell>{formatDate(order.createdAt)}</TableCell><TableCell>{order.status}</TableCell><TableCell className="text-right">{formatCurrency(order.totalAmount)}</TableCell></TableRow>)}
          </TableBody></Table></div>}
      </div>}
    </section>
  );
}
