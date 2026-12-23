import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  QrCode,
  Package,
} from 'lucide-react';
import orderService from '@/services/orderService';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';
import {
  getOrderStatusMeta,
  getPaymentStatusMeta,
  getPaymentMethodLabel,
  isPaymentConfirmed,
  shouldShowPaymentQr,
} from '@/utils/orderStatus';
import Spinner from '@/components/common/Spinner/Spinner';

const formatRemaining = (expiresAt, nowMs) => {
  if (!expiresAt) return null;
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) return null;
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) return 'expired';
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const OrderDetailPage = () => {
  const { id } = useParams();
  return <OrderDetailContent key={id} id={id} />;
};

const OrderDetailContent = ({ id }) => {
  const location = useLocation();
  const seedOrder =
    location.state?.order && String(location.state.order.id) === String(id)
      ? location.state.order
      : null;
  const justCreated = Boolean(location.state?.justCreated && seedOrder);

  const [order, setOrder] = useState(seedOrder);
  const [loading, setLoading] = useState(!seedOrder);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [pollWarning, setPollWarning] = useState('');
  const [verified, setVerified] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const requestIdRef = useRef(0);

  const fetchOrder = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      if (!silent) {
        setRefreshing(true);
        setError('');
      }
      try {
        const latest = await orderService.getOrderById(id);
        if (requestId !== requestIdRef.current) return;
        if (String(latest?.id) !== String(id)) {
          throw new Error('Máy chủ trả về chi tiết của đơn hàng khác.');
        }
        setOrder(latest);
        setVerified(true);
        setPollWarning('');
        setError('');
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setVerified(false);
        const message =
          err?.response?.data?.message ||
          err?.message ||
          'Không thể tải thông tin đơn hàng từ máy chủ.';
        if (silent) {
          setPollWarning('Chưa thể làm mới trạng thái thanh toán. Hệ thống sẽ thử lại.');
        } else {
          setError(message);
        }
      } finally {
        if (requestId === requestIdRef.current) {
          if (!silent) setRefreshing(false);
          setLoading(false);
        }
      }
    },
    [id]
  );

  // Always refresh from backend API on mount / id change (and after reload)
  useEffect(() => {
    let isMounted = true;
    const requestId = ++requestIdRef.current;
    const init = async () => {
      try {
        const latest = await orderService.getOrderById(id);
        if (isMounted && requestId === requestIdRef.current) {
          if (String(latest?.id) !== String(id)) {
            throw new Error('Máy chủ trả về chi tiết của đơn hàng khác.');
          }
          setOrder(latest);
          setVerified(true);
          setError('');
          setPollWarning('');
        }
      } catch (err) {
        if (isMounted && requestId === requestIdRef.current) {
          setVerified(false);
          const message =
            err?.response?.data?.message ||
            err?.message ||
            'Không thể tải thông tin đơn hàng từ máy chủ.';
          if (seedOrder) {
            setPollWarning(
              'Không thể làm mới trạng thái mới nhất từ máy chủ. Vui lòng nhấn kiểm tra lại.'
            );
          } else {
            setError(message);
          }
        }
      } finally {
        if (isMounted && requestId === requestIdRef.current) setLoading(false);
      }
    };
    init();
    return () => {
      isMounted = false;
      requestIdRef.current += 1;
    };
  }, [id, seedOrder]);

  const isPendingBankTransfer =
    order?.paymentMethod === 'BANK_TRANSFER' && order?.paymentStatus === 'PENDING';

  // Poll every 5s only while bank transfer is PENDING
  useEffect(() => {
    if (!order?.id || !isPendingBankTransfer) return undefined;
    const timer = window.setInterval(() => {
      fetchOrder({ silent: true });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [order?.id, isPendingBankTransfer, fetchOrder]);

  // Countdown tick for paymentExpiresAt
  useEffect(() => {
    if (!isPendingBankTransfer || !order?.paymentExpiresAt) return undefined;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPendingBankTransfer, order?.paymentExpiresAt]);

  const handleCopyReference = async () => {
    const refText = order?.paymentReference || order?.orderCode;
    if (!refText) return;
    try {
      await navigator.clipboard.writeText(refText);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS previews; keep silent.
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-4">
        <Spinner size="lg" />
        <p className="text-xs uppercase tracking-[0.2em] text-[#71717A]">
          Đang tải chi tiết đơn hàng...
        </p>
      </div>
    );
  }

  if (error && !order) {
    return (
      <main className="max-w-lg mx-auto py-16 px-4">
        <section
          role="alert"
          className="rounded-3xl bg-red-50 border border-red-200 p-8 text-center space-y-4"
        >
          <div className="w-14 h-14 rounded-full bg-white text-red-600 flex items-center justify-center mx-auto border border-red-200">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-serif font-semibold text-red-900">
              Không thể tải chi tiết đơn hàng
            </h1>
            <p className="text-xs text-red-700 leading-relaxed">{error}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => fetchOrder()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 text-white text-xs font-semibold uppercase tracking-wider hover:bg-red-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Thử lại</span>
            </button>
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#E4E4E7] bg-white text-xs font-semibold text-[#121212] hover:bg-[#F4F4F5]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Về danh sách đơn</span>
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (!order) return null;

  const statusMeta = getOrderStatusMeta(order.status);
  const paymentMeta = getPaymentStatusMeta(order.paymentStatus);
  const paid = isPaymentConfirmed(order);
  const remaining = isPendingBankTransfer
    ? formatRemaining(order.paymentExpiresAt, nowMs)
    : null;
  const canPay =
    isPendingBankTransfer &&
    order.status !== 'CANCELLED' &&
    verified &&
    remaining !== null &&
    remaining !== 'expired';
  const showQr = canPay && shouldShowPaymentQr(order, nowMs, verified);

  return (
    <main className="max-w-3xl mx-auto py-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#71717A] hover:text-[#121212] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại đơn hàng của tôi</span>
        </Link>

        <button
          type="button"
          onClick={() => fetchOrder()}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E4E4E7] bg-white text-xs font-semibold text-[#121212] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Kiểm tra lại trạng thái</span>
        </button>
      </div>

      {/* Status Hero Banner — strictly truthful about PENDING vs PAID */}
      <section className="rounded-3xl bg-white border border-[#E4E4E7] p-6 sm:p-10 shadow-sm space-y-6">
        <div className="text-center space-y-3">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
              paid
                ? 'bg-[#2A4843]/10 text-[#2A4843] border-[#2A4843]/25'
                : order.paymentStatus === 'REVIEW_REQUIRED'
                ? 'bg-orange-50 text-orange-600 border-orange-200'
                : order.paymentStatus === 'REFUND_REQUIRED'
                ? 'bg-orange-50 text-orange-600 border-orange-200'
                : order.paymentStatus === 'REFUNDED'
                ? 'bg-blue-50 text-blue-600 border-blue-200'
                : order.status === 'CANCELLED' || order.paymentStatus === 'EXPIRED'
                ? 'bg-red-50 text-red-600 border-red-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {paid ? (
              <CheckCircle2 className="w-8 h-8" />
            ) : order.paymentStatus === 'REVIEW_REQUIRED' ? (
              <AlertTriangle className="w-8 h-8" />
            ) : order.paymentStatus === 'REFUND_REQUIRED' ? (
              <Clock className="w-8 h-8" />
            ) : order.paymentStatus === 'REFUNDED' ? (
              <CheckCircle2 className="w-8 h-8" />
            ) : order.status === 'CANCELLED' || order.paymentStatus === 'EXPIRED' ? (
              <AlertCircle className="w-8 h-8" />
            ) : (
              <Clock className="w-8 h-8" />
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold text-[#C5A880] tracking-[0.22em] uppercase">
              {paid
                ? 'Đã xác nhận thanh toán'
                : isPendingBankTransfer
                ? canPay ? 'Đơn đã tạo — Chờ thanh toán' : 'Chưa thể tiếp tục thanh toán'
                : justCreated
                ? 'Đơn hàng đã được khởi tạo'
                : 'Chi tiết đơn hàng'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif text-[#121212] tracking-tight">
              {paid
                ? 'Thanh toán đã được xác nhận'
                : order.paymentStatus === 'REVIEW_REQUIRED'
                ? order.status === 'CANCELLED'
                  ? 'Đơn đã hủy — giao dịch chờ đối soát'
                  : 'Giao dịch đang chờ đối soát'
                : order.paymentStatus === 'REFUND_REQUIRED'
                ? 'Đơn cần được xử lý hoàn tiền'
                : order.paymentStatus === 'REFUNDED'
                ? 'Đã ghi nhận hoàn tiền'
                : order.status === 'CANCELLED'
                ? 'Đơn hàng đã bị hủy'
                : order.paymentStatus === 'EXPIRED'
                ? 'Hết hạn thanh toán'
                : isPendingBankTransfer
                ? canPay ? 'Vui lòng hoàn tất chuyển khoản' : 'Tạm dừng chuyển khoản'
                : 'Đơn hàng COD đã được khởi tạo'}
            </h1>
            <p className="text-xs text-[#71717A] max-w-lg mx-auto leading-relaxed">
              {paid
                ? 'Backend đã xác nhận trạng thái thanh toán PAID cho đơn hàng này.'
                : order.paymentStatus === 'REVIEW_REQUIRED'
                ? `Hệ thống ghi nhận giao dịch nhưng cần kiểm tra thủ công (ví dụ lệch số tiền).${order.status === 'CANCELLED' ? ' Đơn đã bị hủy; giao dịch vẫn được giữ để đối soát hoặc hoàn tiền thủ công.' : ''} Vui lòng liên hệ cửa hàng để được hỗ trợ.`
                : order.paymentStatus === 'REFUND_REQUIRED'
                ? 'Đơn đang chờ nhân viên xử lý hoàn tiền. Trạng thái này chưa xác nhận tiền đã được chuyển trả.'
                : order.paymentStatus === 'REFUNDED'
                ? `Hệ thống đã ghi nhận tham chiếu hoàn tiền${order.refundReference ? ` ${order.refundReference}` : ''}${order.refundedAt ? ` vào ${formatDate(order.refundedAt)}` : ''}. Vui lòng liên hệ cửa hàng nếu cần xác nhận giao dịch ngân hàng.`
                : isPendingBankTransfer
                ? canPay
                  ? 'Đơn hàng CHƯA được xác nhận thanh toán. Trạng thái chỉ chuyển sang PAID khi backend xác nhận giao dịch chuyển khoản hợp lệ.'
                  : 'Chưa thể tiếp tục chuyển khoản bằng mã này. Vui lòng kiểm tra lại trạng thái đơn hoặc liên hệ cửa hàng.'
                : order.paymentMethod === 'COD' && !paid
                ? 'Bạn sẽ thanh toán khi nhận hàng. Hệ thống giữ trạng thái thanh toán PENDING cho đến khi xác nhận thu tiền.'
                : 'Xem trạng thái mới nhất của đơn hàng từ hệ thống bên dưới.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#121212] bg-[#FAFAFA] px-3 py-1 rounded-md border border-[#E4E4E7]">
              <Package className="w-3.5 h-3.5 text-[#C5A880]" />
              <span>{order.orderCode || `#${order.id}`}</span>
            </span>
            <span
              className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${paymentMeta.className}`}
            >
              {paymentMeta.label}
            </span>
          </div>
        </div>

        {(pollWarning || error) && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{error || pollWarning}</span>
          </div>
        )}

        {/* QR Payment Block — ONLY when BANK_TRANSFER + PENDING + paymentQrUrl exists */}
        {isPendingBankTransfer && (
          <div className="rounded-2xl border border-[#C5A880]/50 bg-[#C5A880]/5 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#C5A880]" />
                <h2 className="font-serif text-lg text-[#121212]">
                  {canPay ? 'Thông tin chuyển khoản VietQR' : 'Chưa thể tiếp tục chuyển khoản'}
                </h2>
              </div>
              {remaining && remaining !== 'expired' && (
                <span className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-800 text-[11px] font-mono font-bold">
                  Còn lại {remaining}
                </span>
              )}
              {remaining === 'expired' && (
                <span className="px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                  Đã quá hạn — nhấn kiểm tra lại
                </span>
              )}
            </div>

            {!canPay ? (
              <p className="text-xs text-amber-800 bg-white border border-amber-200 rounded-xl p-3">
                {remaining === 'expired'
                  ? 'Mã chuyển khoản đã hết hạn. Không chuyển tiền theo mã cũ; vui lòng kiểm tra lại trạng thái hoặc liên hệ cửa hàng.'
                  : 'Chưa xác minh được trạng thái thanh toán mới nhất. Tạm thời không chuyển khoản; vui lòng kiểm tra lại hoặc liên hệ cửa hàng.'}
              </p>
            ) : showQr ? (
              <div className="flex justify-center">
                <img
                  src={order.paymentQrUrl}
                  alt={`Mã QR thanh toán đơn ${order.orderCode || order.id}`}
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-2xl bg-white p-2 border border-[#E4E4E7] shadow-xs"
                />
              </div>
            ) : (
              <p className="text-xs text-amber-800 bg-white border border-amber-200 rounded-xl p-3">
                Hiện backend chưa trả về mã QR thanh toán cho đơn này. Vui lòng nhấn &ldquo;Kiểm tra lại trạng thái&rdquo; hoặc liên hệ hỗ trợ.
              </p>
            )}

            {canPay && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-white rounded-xl border border-[#E4E4E7] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-[#71717A] block">
                    Nội dung chuyển khoản
                  </span>
                  <strong className="font-mono text-[#121212] break-all">
                    {order.paymentReference || order.orderCode || '—'}
                  </strong>
                </div>
                {(order.paymentReference || order.orderCode) && (
                  <button
                    type="button"
                    onClick={handleCopyReference}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#121212] text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {copiedRef ? <Check className="w-3.5 h-3.5 text-[#2A4843]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRef ? 'Đã chép' : 'Chép'}</span>
                  </button>
                )}
              </div>

              <div className="bg-white rounded-xl border border-[#E4E4E7] p-3">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] block">
                  Số tiền cần chuyển
                </span>
                <strong className="text-base font-serif text-[#121212]">
                  {formatCurrency(order.totalAmount || 0)}
                </strong>
              </div>
            </div>}

            {order.paymentExpiresAt && (
              <p className="text-[11px] text-[#71717A] text-center">
                Hạn thanh toán: <strong className="text-[#121212]">{formatDate(order.paymentExpiresAt)}</strong>. Trang tự động kiểm tra lại mỗi 5 giây khi còn chờ thanh toán.
              </p>
            )}
          </div>
        )}

        {/* Order Metadata */}
        <div className="rounded-2xl bg-[#FAFAFA] border border-[#E4E4E7] p-5 text-xs space-y-3">
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-[#71717A]">Phương thức thanh toán</span>
            <span className="font-semibold text-[#121212]">
              {getPaymentMethodLabel(order.paymentMethod)}
            </span>
          </div>
          {order.createdAt && (
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-[#71717A]">Thời gian tạo đơn</span>
              <span className="font-medium text-[#121212]">{formatDate(order.createdAt)}</span>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-[#71717A]">Người nhận</span>
            <span className="font-medium text-[#121212]">
              {order.receiverName} ({order.receiverPhone})
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-[#71717A]">Địa chỉ giao hàng</span>
            <span className="font-medium text-[#121212] sm:text-right break-words max-w-md">
              {order.shippingAddress}
            </span>
          </div>
          {order.paymentReference && (!isPendingBankTransfer || canPay) && (
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-[#71717A]">Mã tham chiếu thanh toán</span>
              <span className="font-mono font-semibold text-[#121212]">
                {order.paymentReference}
              </span>
            </div>
          )}
        </div>

        {/* Order Items Snapshot */}
        {Array.isArray(order.items) && order.items.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-serif text-lg text-[#121212]">
              Sản phẩm trong đơn ({order.items.length})
            </h2>
            <div className="rounded-2xl border border-[#E4E4E7] divide-y divide-[#E4E4E7] overflow-hidden">
              {order.items.map((item, idx) => (
                <div
                  key={item.id ?? `${item.productName}-${idx}`}
                  className="p-4 flex items-center justify-between gap-3 text-xs bg-white"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#121212] break-words">{item.productName}</p>
                    <p className="text-[#71717A]">
                      {item.sizeName} / {item.colorName} × {item.quantity}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-[#121212]">
                      {formatCurrency(item.subtotal ?? (item.unitPrice || 0) * (item.quantity || 0))}
                    </p>
                    {item.unitPrice !== undefined && (
                      <p className="text-[10px] text-[#71717A]">
                        {formatCurrency(item.unitPrice)} / món
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-between items-baseline pt-4 border-t border-[#E4E4E7]">
          <span className="text-sm font-semibold text-[#121212]">Tổng giá trị đơn</span>
          <span className="text-2xl font-serif font-bold text-[#121212]">
            {formatCurrency(order.totalAmount || 0)}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link to="/orders" className="w-full sm:w-auto">
            <button
              type="button"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-[#E4E4E7] text-[#121212] hover:bg-[#F4F4F5] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <span>Xem tất cả đơn hàng</span>
            </button>
          </Link>
          <Link to="/products" className="w-full sm:w-auto">
            <button
              type="button"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer"
            >
              <span>Tiếp tục mua sắm</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        </div>
      </section>
    </main>
  );
};

export default OrderDetailPage;
