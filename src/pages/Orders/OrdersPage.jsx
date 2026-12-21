import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  QrCode,
  ShoppingBag,
  Calendar,
} from 'lucide-react';
import orderService from '@/services/orderService';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';
import {
  getOrderStatusMeta,
  getPaymentStatusMeta,
  getPaymentMethodLabel,
  isPaymentConfirmed,
} from '@/utils/orderStatus';
import Spinner from '@/components/common/Spinner/Spinner';

export const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const list = await orderService.getMyOrders();
      setOrders(list);
    } catch (err) {
      setOrders([]);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Không thể tải lịch sử đơn hàng từ máy chủ. Vui lòng thử lại.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      try {
        const list = await orderService.getMyOrders();
        if (isMounted) setOrders(list);
      } catch (err) {
        if (isMounted) {
          setOrders([]);
          setError(
            err?.response?.data?.message ||
              err?.message ||
              'Không thể tải lịch sử đơn hàng từ máy chủ. Vui lòng thử lại.'
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-4">
        <Spinner size="lg" />
        <p className="text-xs uppercase tracking-[0.2em] text-[#71717A]">
          Đang tải lịch sử đơn hàng...
        </p>
      </div>
    );
  }

  return (
    <main className="max-w-4xl mx-auto py-8 sm:py-12 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E4E7]">
        <div className="space-y-1">
          <span className="text-[10px] font-semibold tracking-[0.22em] uppercase text-[#C5A880]">
            Bespoke Atelier
          </span>
          <h1 className="text-2xl sm:text-4xl font-serif text-[#121212] tracking-tight">
            Đơn Hàng Của Tôi
          </h1>
          <p className="text-xs text-[#71717A]">
            Theo dõi trạng thái đơn hàng và xác nhận thanh toán trực tiếp từ hệ thống.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchOrders({ isRefresh: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E4E4E7] bg-white text-xs font-semibold text-[#121212] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </header>

      {error ? (
        <section
          role="alert"
          className="rounded-3xl bg-red-50 border border-red-200 p-6 sm:p-8 text-center space-y-4"
        >
          <div className="w-12 h-12 rounded-full bg-white text-red-600 flex items-center justify-center mx-auto border border-red-200">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-serif font-semibold text-red-800">
              Không thể tải đơn hàng
            </h2>
            <p className="text-xs text-red-700 leading-relaxed">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => fetchOrders({ isRefresh: true })}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-red-600 text-white text-xs font-semibold uppercase tracking-wider hover:bg-red-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Thử lại</span>
          </button>
        </section>
      ) : orders.length === 0 ? (
        <section className="rounded-3xl bg-white border border-[#E4E4E7] p-10 sm:p-14 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 rounded-full bg-[#F4F4F5] text-[#71717A] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-serif text-[#121212]">Bạn chưa có đơn hàng nào</h2>
            <p className="text-xs text-[#71717A] max-w-sm mx-auto">
              Các đơn hàng sau khi đặt sẽ hiển thị tại đây để bạn tiện tra cứu và hoàn tất thanh toán.
            </p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-widest transition-colors"
          >
            <span>Khám phá bộ sưu tập</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusMeta = getOrderStatusMeta(order.status);
            const paymentMeta = getPaymentStatusMeta(order.paymentStatus);
            const needsBankTransfer =
              order.paymentMethod === 'BANK_TRANSFER' && !isPaymentConfirmed(order) && order.paymentStatus === 'PENDING';
            const itemCount =
              order.items?.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) || 0;

            return (
              <article
                key={order.id}
                className="rounded-2xl bg-white border border-[#E4E4E7] p-5 sm:p-6 shadow-xs hover:border-[#C5A880]/60 transition-colors space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E4E4E7]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold text-[#121212] bg-[#FAFAFA] px-3 py-1 rounded-md border border-[#E4E4E7]">
                      <Package className="w-3.5 h-3.5 text-[#C5A880]" />
                      <span>{order.orderCode || `#${order.id}`}</span>
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${paymentMeta.className}`}
                    >
                      {paymentMeta.shortLabel}
                    </span>
                  </div>

                  {order.createdAt && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A]">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{formatDate(order.createdAt)}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs text-[#71717A]">
                    <p>
                      Phương thức:{' '}
                      <strong className="text-[#121212]">
                        {getPaymentMethodLabel(order.paymentMethod)}
                      </strong>
                    </p>
                    <p>
                      Số lượng: <strong className="text-[#121212]">{itemCount}</strong> sản phẩm
                      {order.paymentReference ? (
                        <>
                          {' '}· Mã CK:{' '}
                          <span className="font-mono font-semibold text-[#121212]">
                            {order.paymentReference}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="sm:text-right">
                      <span className="text-[10px] uppercase tracking-wider text-[#71717A] block">
                        Tổng tiền
                      </span>
                      <span className="text-lg font-serif font-bold text-[#121212]">
                        {formatCurrency(order.totalAmount || 0)}
                      </span>
                    </div>

                    <Link
                      to={`/orders/${order.id}`}
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap ${
                        needsBankTransfer
                          ? 'bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212]'
                          : 'border border-[#E4E4E7] text-[#121212] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      {needsBankTransfer && <QrCode className="w-3.5 h-3.5" />}
                      <span>{needsBankTransfer ? 'Thanh toán' : 'Xem chi tiết'}</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};

export default OrdersPage;
