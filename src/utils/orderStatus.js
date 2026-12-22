export const isPaymentConfirmed = (order) => order?.paymentStatus === 'PAID';

export const shouldShowPaymentQr = (order, nowMs = Date.now(), verified = false) =>
  order?.paymentMethod === 'BANK_TRANSFER' &&
  order?.paymentStatus === 'PENDING' &&
  order?.status !== 'CANCELLED' &&
  verified &&
  Number.isFinite(new Date(order?.paymentExpiresAt).getTime()) &&
  new Date(order.paymentExpiresAt).getTime() > nowMs &&
  Boolean(order?.paymentQrUrl);

export const getOrderStatusMeta = (status) => {
  switch (status) {
    case 'CONFIRMED':
      return {
        label: 'Đã xác nhận',
        className: 'bg-[#C5A880]/20 text-[#8F7249] border-[#C5A880]/40',
      };
    case 'SHIPPING':
      return {
        label: 'Đang giao hàng',
        className: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'DELIVERED':
    case 'COMPLETED':
      return {
        label: 'Đã giao hàng',
        className: 'bg-[#2A4843]/15 text-[#2A4843] border-[#2A4843]/30',
      };
    case 'CANCELLED':
      return {
        label: 'Đã hủy',
        className: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'REFUND_REQUIRED':
      return {
        label: 'Chờ hoàn tiền',
        className: 'bg-orange-50 text-orange-700 border-orange-200',
      };
    case 'PENDING':
    default:
      return {
        label: status === 'PENDING' ? 'Đang chờ xử lý' : status || 'Đang chờ xử lý',
        className: 'bg-amber-50 text-amber-700 border-amber-200',
      };
  }
};

export const getPaymentStatusMeta = (paymentStatus) => {
  switch (paymentStatus) {
    case 'PAID':
      return {
        label: 'Đã xác nhận thanh toán (PAID)',
        shortLabel: 'PAID · Đã thanh toán',
        className: 'bg-[#2A4843]/15 text-[#2A4843] border-[#2A4843]/30',
      };
    case 'REFUND_REQUIRED':
      return {
        label: 'Cần hoàn tiền (chưa xác nhận đã hoàn)',
        shortLabel: 'Cần hoàn tiền',
        className: 'bg-orange-50 text-orange-700 border-orange-200',
      };
    case 'REFUNDED':
      return {
        label: 'Đã ghi nhận hoàn tiền',
        shortLabel: 'Đã ghi nhận hoàn tiền',
        className: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'REVIEW_REQUIRED':
      return {
        label: 'Cần đối soát thanh toán (REVIEW_REQUIRED)',
        shortLabel: 'REVIEW_REQUIRED · Cần đối soát',
        className: 'bg-orange-50 text-orange-700 border-orange-200',
      };
    case 'EXPIRED':
      return {
        label: 'Đã hết hạn thanh toán (EXPIRED)',
        shortLabel: 'EXPIRED · Hết hạn',
        className: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'FAILED':
      return {
        label: 'Thanh toán thất bại (FAILED)',
        shortLabel: 'FAILED · Thất bại',
        className: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'PENDING':
    default:
      return {
        label: 'Chưa thanh toán (PENDING)',
        shortLabel: 'PENDING · Chưa thanh toán',
        className: 'bg-amber-50 text-amber-700 border-amber-200',
      };
  }
};

export const getPaymentMethodLabel = (paymentMethod) =>
  paymentMethod === 'BANK_TRANSFER'
    ? 'Chuyển khoản ngân hàng (VietQR)'
    : 'Thanh toán khi nhận hàng (COD)';
