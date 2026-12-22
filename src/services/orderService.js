import apiInstance from './api';
import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import { tokenStorage } from '@/utils/tokenStorage';

const requireAuthToken = () => {
  const token = tokenStorage.getToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập để truy cập đơn hàng.');
  }
  return token;
};

export const orderService = {
  /**
   * Tạo đơn hàng mới từ giỏ hàng hiện tại.
   * Không fallback sang dữ liệu giả/localStorage khi API lỗi.
   * @param {Object} orderData - { receiverName, receiverPhone, shippingAddress, paymentMethod }
   */
  createOrder: async (orderData) => {
    requireAuthToken();
    const response = await apiInstance.post(API_ENDPOINTS.ORDERS.CREATE, orderData);
    return response.data?.data ?? response.data;
  },

  /**
   * Lấy lịch sử đơn hàng của người dùng hiện tại.
   * Truyền lỗi API ra ngoài để không hiển thị dữ liệu cũ từ localStorage.
   */
  getMyOrders: async () => {
    requireAuthToken();
    const response = await apiInstance.get(API_ENDPOINTS.ORDERS.HISTORY);
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (!Array.isArray(data)) {
      throw new Error('Dữ liệu lịch sử đơn hàng không hợp lệ.');
    }
    return data;
  },

  /**
   * Lấy chi tiết đơn hàng theo ID.
   * Truyền lỗi API ra ngoài để không hiển thị dữ liệu cũ từ localStorage.
   */
  getOrderById: async (id) => {
    requireAuthToken();
    const response = await apiInstance.get(API_ENDPOINTS.ORDERS.DETAIL(id));
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (!data || typeof data !== 'object') {
      throw new Error('Không tìm thấy thông tin đơn hàng.');
    }
    return data;
  },
};

export default orderService;
