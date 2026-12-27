import apiInstance from './api';
import { productService } from './productService';
import { API_ENDPOINTS } from '@/constants/apiEndpoints';

const requireList = (response, label) => {
  const data = response.data?.data !== undefined ? response.data.data : response.data;
  if (!Array.isArray(data)) {
    throw new Error(`Máy chủ trả về ${label} không hợp lệ.`);
  }
  return data;
};

const requireEntity = (response, label, expectedId) => {
  const data = response.data?.data !== undefined ? response.data.data : response.data;
  if (
    !data ||
    typeof data !== 'object' ||
    data.id == null ||
    (expectedId != null && String(data.id) !== String(expectedId))
  ) {
    throw new Error(`Máy chủ trả về ${label} không hợp lệ.`);
  }
  return data;
};

export const adminService = {
  getCustomers: async ({ query = '', page = 0, size = 20 } = {}) => {
    const response = await apiInstance.get('/admin/customers', { params: { query, page, size } });
    const data = response.data?.data;
    if (!data || !Array.isArray(data.content) || typeof data.totalElements !== 'number') {
      throw new Error('Máy chủ trả về danh sách khách hàng không hợp lệ.');
    }
    return data;
  },

  createCustomer: async ({ fullName, email }) => {
    const response = await apiInstance.post('/admin/customers', { fullName, email });
    return requireEntity(response, 'khách hàng vừa tạo');
  },

  updateCustomer: async (id, fullName) => {
    const response = await apiInstance.patch(`/admin/customers/${id}`, { fullName });
    return requireEntity(response, 'khách hàng vừa sửa', id);
  },

  setCustomerStatus: async (id, status) => {
    const response = await apiInstance.patch(`/admin/customers/${id}/status`, { status });
    return requireEntity(response, 'khách hàng vừa cập nhật trạng thái', id);
  },

  deleteCustomer: async (id) => {
    await apiInstance.delete(`/admin/customers/${id}`);
  },

  getCustomerById: async (id) => {
    const response = await apiInstance.get(`/admin/customers/${id}`);
    return requireEntity(response, 'khách hàng', id);
  },
  /**
   * Lấy danh sách toàn bộ sản phẩm kèm đầy đủ biến thể thật từ Backend Neon Database
   */
  getProductsWithVariants: async () => {
    const response = await apiInstance.get('/admin/products');
    return requireList(response, 'danh sách sản phẩm');
  },

  /**
   * Nạp chi tiết sản phẩm kèm danh sách biến thể thật từ Backend Database.
   * Để lỗi truyền ra ngoài để UI không hiểu nhầm lỗi API là sản phẩm chưa có biến thể.
   */
  loadProductDetail: async (productId) => {
    const res = await productService.getProductById(productId);
    return res?.data || res || null;
  },

  /**
   * Thêm sản phẩm thời trang may đo mới vào Backend Database
   */
  createProduct: async (productData) => {
    const response = await apiInstance.post('/admin/products', productData);
    return requireEntity(response, 'sản phẩm vừa tạo');
  },

  /**
   * Cập nhật thông tin tác phẩm may đo trong Backend Database
   */
  updateProduct: async (productId, updatedData) => {
    const response = await apiInstance.put(`/admin/products/${productId}`, updatedData);
    return requireEntity(response, 'sản phẩm vừa sửa', productId);
  },

  /**
   * Ẩn sản phẩm khỏi cửa hàng (backend DELETE /api/admin/products/{id} chuyển trạng thái sang INACTIVE).
   */
  deleteProduct: async (productId) => {
    const response = await apiInstance.delete(`/admin/products/${productId}`);
    return response.data?.data || response.data;
  },

  /**
   * Thêm biến thể Size / Màu sắc mới.
   * Lưu ý hợp đồng hiện tại: trùng product/size/color sẽ cập nhật đè stock, giá phụ và ảnh của biến thể cũ.
   */
  addVariant: async (productId, variantData) => {
    const response = await apiInstance.post(`/admin/products/${productId}/variants`, variantData);
    return requireEntity(response, 'biến thể vừa tạo');
  },

  /**
   * Xóa biến thể chưa được tham chiếu bởi giỏ hoặc đơn hàng.
   */
  deleteVariant: async (variantId) => {
    const response = await apiInstance.delete(`/admin/variants/${variantId}`);
    return response.data?.data || response.data;
  },

  /**
   * Cập nhật số lượng tồn kho cho một biến thể sản phẩm trực tiếp vào Database Neon
   */
  updateVariantStock: async (variantId, newStock) => {
    const response = await apiInstance.put(`/admin/variants/${variantId}/stock`, {
      stockQuantity: Number(newStock),
    });
    return requireEntity(response, 'biến thể vừa cập nhật', variantId);
  },

  getOrderPage: async ({ page, group }) => {
    const response = await apiInstance.get(API_ENDPOINTS.ADMIN.ORDER_PAGE, { params: { page, group } });
    const data = response.data?.data;
    if (!Array.isArray(data?.orders?.content) || typeof data.orders.totalPages !== 'number'
        || typeof data.totalOrderCount !== 'number' || typeof data.totalOrderValue !== 'number') {
      throw new Error('Máy chủ trả về trang đơn hàng không hợp lệ.');
    }
    return data;
  },

  getPaymentReconciliation: async () => {
    const response = await apiInstance.get(API_ENDPOINTS.ADMIN.PAYMENT_RECONCILIATION);
    return requireList(response, 'danh sách giao dịch đối soát');
  },

  /**
   * Cập nhật trạng thái đơn hàng trong Database Neon
   * (PENDING -> CONFIRMED -> SHIPPING -> DELIVERED -> CANCELLED)
   */
  updateOrderStatus: async (orderId, newStatus) => {
    const response = await apiInstance.put(API_ENDPOINTS.ADMIN.ORDER_STATUS(orderId), {
      status: newStatus,
    });
    return requireEntity(response, 'đơn hàng vừa cập nhật', orderId);
  },

  confirmManualRefund: async (orderId, refundReference) => {
    const response = await apiInstance.post(API_ENDPOINTS.ADMIN.CONFIRM_REFUND(orderId), {
      refundReference,
    });
    return requireEntity(response, 'đơn hàng sau hoàn tiền', orderId);
  },
};

export default adminService;
