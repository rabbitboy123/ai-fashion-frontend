import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Package,
  ShoppingBag,
  TrendingUp,
  Layers,
  ChevronDown,
  ChevronRight,
  Plus,
  Save,
  Check,
  X,
  ExternalLink,
  Search,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  AlertTriangle,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import adminService from '@/services/adminService';
import { categoryService } from '@/services/categoryService';
import { formatCurrency } from '@/utils/formatCurrency';
import Spinner from '@/components/common/Spinner/Spinner';
import ImageUploader from '@/components/admin/ImageUploader';
import AdminShell from '@/components/admin/AdminShell';
import AdminCustomersPanel from '@/components/admin/AdminCustomersPanel';
import { Button } from '@/components/ui/button';

const LUXURY_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=600&auto=format&fit=crop';

const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL'];
const COLOR_OPTIONS = [
  'Đen Onyx',
  'Trắng Ngà',
  'Vàng Champagne',
  'Xanh Emerald',
  'Đỏ Mận Plum',
  'Xanh Navy',
  'Hồng Pastel',
];

const getErrorMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

const getProductTotalStock = (product) =>
  Array.isArray(product?.variants)
    ? product.variants.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0)
    : Number(product?.totalStock) || 0;

const getPaymentStatusStyle = (status) => {
  switch (status) {
    case 'PAID':
      return 'bg-[#2A4843]/15 text-[#2A4843] border-[#2A4843]/30';
    case 'REVIEW_REQUIRED':
    case 'REFUND_REQUIRED':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'REFUNDED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'EXPIRED':
    case 'FAILED':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200';
  }
};

export const AdminDashboardPage = () => {
  const [activeTab, setActiveTab] = useState('inventory');
  const [products, setProducts] = useState([]);
  const [orderPage, setOrderPage] = useState(0);
  const [orderGroup, setOrderGroup] = useState('ALL');
  const [orderRevision, setOrderRevision] = useState(0);
  const [orderView, setOrderView] = useState({ key: null, data: null, error: '' });
  const orderKey = `${orderPage}:${orderGroup}:${orderRevision}`;
  const orderLoading = orderView.key !== orderKey;
  const orderError = orderLoading ? '' : orderView.error;
  const orderData = orderView.data;
  const orders = orderData?.orders.content ?? [];
  const reloadOrders = () => setOrderRevision((revision) => revision + 1);
  const [paymentReconciliation, setPaymentReconciliation] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reconciliationError, setReconciliationError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const [expandedProduct, setExpandedProduct] = useState(null);
  const [loadingVariants, setLoadingVariants] = useState({});
  const [variantLoadErrors, setVariantLoadErrors] = useState({});
  const [stockInputs, setStockInputs] = useState({});
  const [savingStockId, setSavingStockId] = useState(null);
  const [savedSuccess, setSavedSuccess] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReference, setRefundReference] = useState('');
  const [refundConfirmed, setRefundConfirmed] = useState(false);
  const [confirmingRefund, setConfirmingRefund] = useState(false);
  const [refundError, setRefundError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal Thêm tác phẩm
  const [showAddModal, setShowAddModal] = useState(false);
  const [submittingProduct, setSubmittingProduct] = useState(false);
  const [modalError, setModalError] = useState('');
  const [newProduct, setNewProduct] = useState({
    name: '',
    categoryId: '',
    price: 15000000,
    brand: 'Bespoke Atelier',
    material: 'Lụa Tơ Tằm Thượng Hạng',
    style: 'Sang Trọng',
    occasion: 'Dạ Tiệc',
    imageUrl: '',
    description: '',
  });

  // Modal Sửa tác phẩm
  const [editingProduct, setEditingProduct] = useState(null);

  // Xác nhận thay đổi trạng thái bán
  const [visibilityTarget, setVisibilityTarget] = useState(null);
  const [savingVisibility, setSavingVisibility] = useState(false);

  // Modal Thêm Biến thể mới cho tác phẩm cụ thể
  const [variantModalProductId, setVariantModalProductId] = useState(null);
  const [submittingVariant, setSubmittingVariant] = useState(false);
  const [newVariantData, setNewVariantData] = useState({
    sizeName: 'M',
    colorName: 'Đen Onyx',
    stockQuantity: 15,
    additionalPrice: 0,
  });

  // Modal Xác nhận Xóa vật lý biến thể
  const [deletingVariantTarget, setDeletingVariantTarget] = useState(null); // { productId, variant }
  const [isDeletingVariant, setIsDeletingVariant] = useState(false);

  const showFeedback = useCallback((type, text) => {
    setFeedback({ type, text });
  }, []);

  const loadDashboardData = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError('');
    setReconciliationError('');
    setCategoryError('');

    try {
      const [productList, catRes] = await Promise.all([
        adminService.getProductsWithVariants(),
        categoryService.getAllCategories().catch(() => null),
      ]);

      setProducts(productList);

      const catList = catRes?.data || catRes || [];
      if (Array.isArray(catList) && catList.length > 0) {
        setCategories(catList);
      } else {
        setCategories([]);
        setCategoryError('Chưa tải được danh mục. Không thể thêm sản phẩm cho đến khi danh mục có sẵn.');
      }

      const initialStock = {};
      productList.forEach((p) => {
        p.variants?.forEach((v) => {
          initialStock[v.id] = v.stockQuantity;
        });
      });
      setStockInputs(initialStock);

      try {
        const reconciliation = await adminService.getPaymentReconciliation();
        setPaymentReconciliation(reconciliation);
      } catch (err) {
        setPaymentReconciliation([]);
        setReconciliationError(
          getErrorMessage(err, 'Không thể tải danh sách giao dịch cần đối soát từ backend.')
        );
      }
    } catch (err) {
      setLoadError(
        getErrorMessage(err, 'Không thể tải dữ liệu quản trị từ máy chủ. Vui lòng thử lại.')
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const initDashboard = async () => {
      try {
        const [productList, catRes] = await Promise.all([
          adminService.getProductsWithVariants(),
          categoryService.getAllCategories().catch(() => null),
        ]);
        if (!isMounted) return;

        setProducts(productList);

        const catList = catRes?.data || catRes || [];
        if (Array.isArray(catList) && catList.length > 0) {
          setCategories(catList);
        } else {
          setCategoryError('Chưa tải được danh mục. Không thể thêm sản phẩm cho đến khi danh mục có sẵn.');
        }

        const initialStock = {};
        productList.forEach((p) => {
          p.variants?.forEach((v) => {
            initialStock[v.id] = v.stockQuantity;
          });
        });
        setStockInputs(initialStock);

        try {
          const reconciliation = await adminService.getPaymentReconciliation();
          if (isMounted) setPaymentReconciliation(reconciliation);
        } catch (err) {
          if (isMounted) {
            setPaymentReconciliation([]);
            setReconciliationError(
              getErrorMessage(err, 'Không thể tải danh sách giao dịch cần đối soát từ backend.')
            );
          }
        }
      } catch (err) {
        if (isMounted) {
          setLoadError(
            getErrorMessage(err, 'Không thể tải dữ liệu quản trị từ máy chủ. Vui lòng thử lại.')
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initDashboard();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let current = true;
    adminService.getOrderPage({ page: orderPage, group: orderGroup })
      .then((data) => {
        if (!current) return;
        const lastPage = Math.max(0, data.orders.totalPages - 1);
        if (orderPage > lastPage) {
          setOrderPage(lastPage);
          return;
        }
        setOrderView({ key: orderKey, data, error: '' });
      })
      .catch((err) => {
        if (current) {
          setOrderView((previous) => ({
            ...previous,
            key: orderKey,
            error: getErrorMessage(err, 'Không thể tải đơn hàng. Vui lòng thử lại.'),
          }));
        }
      });
    return () => { current = false; };
  }, [orderKey, orderGroup, orderPage]);

  const refreshDashboard = () => {
    setOrderPage(0);
    reloadOrders();
    loadDashboardData({ isRefresh: true });
  };

  // Mở rộng sản phẩm và nạp biến thể thật nếu chưa có
  const handleToggleExpand = async (productId) => {
    if (expandedProduct === productId) {
      setExpandedProduct(null);
      return;
    }

    setExpandedProduct(productId);
    const targetProduct = products.find((p) => p.id === productId);

    if (!targetProduct?.variants || targetProduct.variants.length === 0) {
      setLoadingVariants((prev) => ({ ...prev, [productId]: true }));
      setVariantLoadErrors((prev) => ({ ...prev, [productId]: '' }));
      try {
        const detailed = await adminService.loadProductDetail(productId);
        if (detailed && Array.isArray(detailed.variants)) {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === productId ? { ...p, variants: detailed.variants } : p
            )
          );

          setStockInputs((prev) => {
            const next = { ...prev };
            detailed.variants.forEach((v) => {
              if (next[v.id] === undefined) {
                next[v.id] = v.stockQuantity;
              }
            });
            return next;
          });
        }
      } catch (err) {
        setVariantLoadErrors((prev) => ({
          ...prev,
          [productId]: getErrorMessage(err, 'Không thể nạp danh sách biến thể từ máy chủ.'),
        }));
      } finally {
        setLoadingVariants((prev) => ({ ...prev, [productId]: false }));
      }
    }
  };

  // Cập nhật số lượng tồn kho của một biến thể trực tiếp vào backend
  const handleSaveStock = async (variantId) => {
    const rawValue = stockInputs[variantId];
    const newQty = Number(rawValue);
    if (rawValue === '' || rawValue === undefined || !Number.isInteger(newQty) || newQty < 0) {
      showFeedback('error', 'Số lượng tồn kho phải là số nguyên không âm.');
      return;
    }

    setSavingStockId(variantId);
    try {
      const updated = await adminService.updateVariantStock(variantId, newQty);
      const savedQty = updated?.stockQuantity ?? newQty;

      setStockInputs((prev) => ({ ...prev, [variantId]: savedQty }));
      setProducts((prev) =>
        prev.map((p) => {
          const hasVariant = p.variants?.some((v) => v.id === variantId);
          if (!hasVariant) return p;
          const updatedVariants = p.variants.map((v) =>
            v.id === variantId ? { ...v, ...(updated || {}), stockQuantity: savedQty } : v
          );
          return {
            ...p,
            variants: updatedVariants,
            totalStock: updatedVariants.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0),
          };
        })
      );

      setSavedSuccess(variantId);
      setTimeout(() => setSavedSuccess((prev) => (prev === variantId ? null : prev)), 2000);
      showFeedback('success', `Đã cập nhật tồn kho biến thể #${variantId} thành ${savedQty}.`);
    } catch (err) {
      showFeedback('error', getErrorMessage(err, 'Không thể cập nhật tồn kho biến thể.'));
    } finally {
      setSavingStockId(null);
    }
  };

  // Đổi trạng thái đơn hàng
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const updated = await adminService.updateOrderStatus(orderId, newStatus);
      reloadOrders();
      showFeedback('success', `Đã cập nhật trạng thái đơn #${orderId} sang ${updated?.status || newStatus}.`);
    } catch (err) {
      showFeedback('error', getErrorMessage(err, 'Không thể cập nhật trạng thái đơn hàng.'));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const openRefundModal = (order) => {
    setRefundTarget(order);
    setRefundReference('');
    setRefundConfirmed(false);
    setRefundError('');
  };

  const handleConfirmRefund = async (event) => {
    event.preventDefault();
    if (!refundTarget || confirmingRefund) return;
    const reference = refundReference.trim();
    if (!reference || reference.length > 100 || !refundConfirmed) {
      setRefundError('Nhập mã tham chiếu tối đa 100 ký tự và xác nhận đã hoàn tiền ngoài hệ thống.');
      return;
    }

    setConfirmingRefund(true);
    setRefundError('');
    try {
      const updated = await adminService.confirmManualRefund(refundTarget.id, reference);
      if (String(updated?.id) !== String(refundTarget.id)) {
        throw new Error('Máy chủ không trả về đúng đơn hàng sau khi ghi nhận hoàn tiền.');
      }
      reloadOrders();
      setRefundTarget(null);
      showFeedback('success', `Đã ghi nhận tham chiếu hoàn tiền cho đơn #${updated.id}.`);
    } catch (err) {
      setRefundError(getErrorMessage(err, 'Không thể ghi nhận hoàn tiền. Vui lòng kiểm tra lại trạng thái đơn.'));
    } finally {
      setConfirmingRefund(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!cancelTarget || cancellingOrder) return;
    setCancellingOrder(true);
    setCancelError('');
    try {
      const updated = await adminService.updateOrderStatus(cancelTarget.id, 'CANCELLED');
      if (String(updated?.id) !== String(cancelTarget.id)) {
        throw new Error('Máy chủ không trả về đúng đơn hàng sau khi yêu cầu hủy.');
      }
      reloadOrders();
      setCancelTarget(null);
      showFeedback(
        'success',
        updated.status === 'REFUND_REQUIRED'
          ? `Đơn #${updated.id} đang chờ hoàn tiền. Chưa được coi là đã hoàn tiền hoặc hủy xong.`
          : `Đơn #${updated.id} đã được hủy theo trạng thái backend.`
      );
    } catch (err) {
      setCancelError(getErrorMessage(err, 'Không thể hủy đơn. Vui lòng kiểm tra lại trạng thái mới nhất.'));
    } finally {
      setCancellingOrder(false);
    }
  };

  // Thêm sản phẩm mới
  const handleOpenAddModal = () => {
    setModalError('');
    setNewProduct({
      name: '',
      categoryId: categories[0]?.id ?? '',
      price: 15000000,
      brand: 'Bespoke Atelier',
      material: 'Lụa Tơ Tằm Thượng Hạng',
      style: 'Sang Trọng',
      occasion: 'Dạ Tiệc',
      imageUrl: '',
      description: '',
    });
    setShowAddModal(true);
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!newProduct.name.trim()) {
      setModalError('Vui lòng nhập tên tác phẩm.');
      return;
    }
    if (!categories.some((category) => String(category.id) === String(newProduct.categoryId))) {
      setModalError('Danh mục chưa sẵn sàng. Vui lòng làm mới trang quản trị rồi thử lại.');
      return;
    }
    if (!Number.isFinite(Number(newProduct.price)) || Number(newProduct.price) < 0) {
      setModalError('Giá niêm yết phải là số không âm.');
      return;
    }

    setSubmittingProduct(true);
    try {
      const payload = {
        ...newProduct,
        name: newProduct.name.trim(),
        price: Number(newProduct.price),
        imageUrl: newProduct.imageUrl || LUXURY_FALLBACK_IMG,
      };
      const created = await adminService.createProduct(payload);
      setProducts((prev) => [created, ...prev]);

      if (created?.variants) {
        setStockInputs((prev) => {
          const next = { ...prev };
          created.variants.forEach((v) => {
            next[v.id] = v.stockQuantity;
          });
          return next;
        });
      }

      setShowAddModal(false);
      showFeedback(
        'success',
        `Đã tạo tác phẩm "${created?.name || payload.name}" thành công. (Backend tự tạo biến thể mặc định nếu áp dụng.)`
      );
    } catch (err) {
      setModalError(getErrorMessage(err, 'Không thể tạo sản phẩm mới.'));
    } finally {
      setSubmittingProduct(false);
    }
  };

  // Sửa tác phẩm
  const handleOpenEditModal = (e, product) => {
    e.stopPropagation();
    setModalError('');
    setEditingProduct({
      id: product.id,
      name: product.name || '',
      price: product.price ?? 0,
      categoryId: product.categoryId ?? product.category?.id ?? '',
      brand: product.brand || 'Bespoke Atelier',
      material: product.material || 'Lụa Tơ Tằm Thượng Hạng',
      style: product.style || 'Sang Trọng',
      occasion: product.occasion || 'Dạ Tiệc',
      imageUrl: product.imageUrl || '',
      description: product.description || '',
    });
  };

  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setModalError('');

    if (!editingProduct.name.trim()) {
      setModalError('Vui lòng nhập tên tác phẩm.');
      return;
    }
    if (!Number.isFinite(Number(editingProduct.price)) || Number(editingProduct.price) < 0) {
      setModalError('Giá niêm yết phải là số không âm.');
      return;
    }

    setSubmittingProduct(true);
    try {
      const payload = {
        ...editingProduct,
        name: editingProduct.name.trim(),
        price: Number(editingProduct.price),
        ...(categories.length === 0 ? { categoryId: undefined } : {}),
      };
      const updated = await adminService.updateProduct(editingProduct.id, payload);
      setProducts((prev) =>
        prev.map((p) => (p.id === editingProduct.id ? { ...p, ...updated } : p))
      );
      setEditingProduct(null);
      showFeedback('success', `Đã cập nhật tác phẩm "${updated?.name || payload.name}".`);
    } catch (err) {
      setModalError(getErrorMessage(err, 'Không thể cập nhật tác phẩm.'));
    } finally {
      setSubmittingProduct(false);
    }
  };

  // Ẩn tác phẩm (backend DELETE chuyển sang INACTIVE, không xóa vật lý)
  const openVisibilityModal = (e, product) => {
    e.stopPropagation();
    setModalError('');
    setVisibilityTarget(product);
  };

  const reopening = visibilityTarget?.status === 'INACTIVE';
  const visibilityAction = reopening ? 'Mở bán lại' : 'Ẩn sản phẩm';

  const saveVisibility = async () => {
    if (!visibilityTarget) return;
    setModalError('');
    setSavingVisibility(true);
    try {
      const status = reopening ? 'ACTIVE' : 'INACTIVE';
      if (reopening) {
        await adminService.updateProduct(visibilityTarget.id, { status });
      } else {
        await adminService.deleteProduct(visibilityTarget.id);
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === visibilityTarget.id ? { ...p, status } : p
        )
      );
      showFeedback(
        'success',
        `Đã chuyển tác phẩm "${visibilityTarget.name}" sang trạng thái ${status}.`
      );
      setVisibilityTarget(null);
    } catch (err) {
      setModalError(getErrorMessage(err, 'Không thể cập nhật trạng thái bán.'));
    } finally {
      setSavingVisibility(false);
    }
  };

  // Thêm biến thể mới cho sản phẩm
  const handleOpenAddVariantModal = (productId) => {
    setModalError('');
    setVariantModalProductId(productId);
    setNewVariantData({
      sizeName: 'M',
      colorName: 'Đen Onyx',
      stockQuantity: 15,
      additionalPrice: 0,
    });
  };

  const variantTargetProduct = products.find((p) => p.id === variantModalProductId);
  const matchingExistingVariant = variantTargetProduct?.variants?.find(
    (v) =>
      v.sizeName?.trim().toLowerCase() === newVariantData.sizeName?.trim().toLowerCase() &&
      v.colorName?.trim().toLowerCase() === newVariantData.colorName?.trim().toLowerCase()
  );

  const handleSaveNewVariant = async (e) => {
    e.preventDefault();
    if (!variantModalProductId) return;
    setModalError('');

    const qty = Number(newVariantData.stockQuantity);
    const extra = Number(newVariantData.additionalPrice || 0);
    if (!Number.isInteger(qty) || qty < 0) {
      setModalError('Số lượng tồn kho phải là số nguyên không âm.');
      return;
    }
    if (!Number.isFinite(extra) || extra < 0) {
      setModalError('Phụ phí phải là số không âm.');
      return;
    }

    setSubmittingVariant(true);
    try {
      const latestProducts = await adminService.getProductsWithVariants();
      const latestTarget = latestProducts.find((product) => product.id === variantModalProductId);
      if (!latestTarget || !Array.isArray(latestTarget.variants)) {
        throw new Error('Chưa xác minh được danh sách biến thể hiện tại. Vui lòng làm mới và thử lại.');
      }
      const duplicate = latestTarget.variants.some(
        (variant) =>
          variant.sizeName?.trim().toLowerCase() === newVariantData.sizeName.trim().toLowerCase() &&
          variant.colorName?.trim().toLowerCase() === newVariantData.colorName.trim().toLowerCase()
      );
      if (duplicate) {
        setModalError('Biến thể size/màu đã tồn tại. Tạm dừng thao tác để tránh ghi đè tồn kho và giá; chờ quy tắc xử lý trùng được chốt.');
        return;
      }
      const added = await adminService.addVariant(variantModalProductId, {
        ...newVariantData,
        stockQuantity: qty,
        additionalPrice: extra,
      });

      let replacedExisting = false;
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== variantModalProductId) return p;
          const currentVars = p.variants || [];
          const existingIdx = currentVars.findIndex((v) => v.id === added.id);
          let nextVars;
          if (existingIdx >= 0) {
            replacedExisting = true;
            nextVars = currentVars.map((v) => (v.id === added.id ? added : v));
          } else {
            nextVars = [...currentVars, added];
          }
          return {
            ...p,
            variants: nextVars,
            totalStock: nextVars.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0),
          };
        })
      );

      setStockInputs((prev) => ({
        ...prev,
        [added.id]: added.stockQuantity,
      }));

      setVariantModalProductId(null);
      showFeedback(
        'success',
        replacedExisting || matchingExistingVariant
          ? `Đã cập nhật đè biến thể ${added.sizeName} / ${added.colorName} (stock: ${added.stockQuantity}) theo hành vi backend hiện tại.`
          : `Đã thêm biến thể ${added.sizeName} / ${added.colorName} (stock: ${added.stockQuantity}).`
      );
    } catch (err) {
      setModalError(getErrorMessage(err, 'Không thể lưu biến thể mới.'));
    } finally {
      setSubmittingVariant(false);
    }
  };

  // Xóa vật lý biến thể (có modal xác nhận thay cho window.confirm)
  const handleOpenDeleteVariantModal = (productId, variant) => {
    setModalError('');
    setDeletingVariantTarget({ productId, variant });
  };

  const handleConfirmDeleteVariant = async () => {
    if (!deletingVariantTarget) return;
    const { productId, variant } = deletingVariantTarget;
    setModalError('');
    setIsDeletingVariant(true);
    try {
      await adminService.deleteVariant(variant.id);
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          const nextVars = (p.variants || []).filter((v) => v.id !== variant.id);
          return {
            ...p,
            variants: nextVars,
            totalStock: nextVars.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0),
          };
        })
      );
      setDeletingVariantTarget(null);
      showFeedback(
        'success',
        `Đã xóa vật lý biến thể ${variant.sizeName} / ${variant.colorName} (#${variant.id}).`
      );
    } catch (err) {
      const message = getErrorMessage(err, 'Không thể xóa biến thể này.');
      if ([404, 409].includes(err.response?.status)) {
        setDeletingVariantTarget(null);
        showFeedback('error', message);
        await loadDashboardData({ isRefresh: true });
      } else {
        setModalError(message);
      }
    } finally {
      setIsDeletingVariant(false);
    }
  };

  // Tính toán KPI thống kê
  const totalVariants = products.reduce((sum, p) => sum + (p.variants?.length || 0), 0);
  const totalStockCount = products.reduce((sum, p) => sum + getProductTotalStock(p), 0);

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredProducts = products.filter(
    (p) =>
      p.name?.toLowerCase().includes(normalizedSearch) ||
      p.brand?.toLowerCase().includes(normalizedSearch)
  );

  if (loading) {
    return (
      <div className="py-28 flex flex-col justify-center items-center gap-4">
        <Spinner size="lg" />
        <p className="text-xs uppercase tracking-[0.25em] text-[#71717A]">
          Đang nạp dữ liệu Atelier Executive Portal...
        </p>
      </div>
    );
  }

  return (
    <AdminShell activeSection={activeTab} onSectionChange={setActiveTab}>
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 animate-fadeIn sm:space-y-8 sm:px-6 sm:py-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E4E4E7]">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#121212] text-[#C5A880] text-[10px] font-semibold tracking-[0.25em] uppercase border border-[#C5A880]/30 shadow-xs">
            <Sparkles className="w-3 h-3" />
            <span>Atelier Executive Portal</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-serif text-[#121212] tracking-tight">
            Quản Trị Hệ Thống May Đo
          </h1>
          <p className="text-xs text-[#71717A] font-light">
            {activeTab === 'inventory' && 'Quản lý sản phẩm, trạng thái bán và tồn kho theo biến thể.'}
            {activeTab === 'orders' && 'Theo dõi đơn hàng, cập nhật trạng thái và ghi nhận hoàn tiền thủ công.'}
            {activeTab === 'customers' && 'Quản lý hồ sơ, trạng thái tài khoản và lịch sử mua hàng.'}
            {activeTab === 'payments' && 'Theo dõi giao dịch chuyển khoản cần đối soát.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={refreshDashboard}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E4E4E7] bg-white text-xs font-semibold text-[#121212] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E4E4E7] text-xs font-semibold text-[#121212] hover:bg-[#F4F4F5] transition-colors"
          >
            <span>Xem Gian Hàng</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          {activeTab === 'inventory' && <button
            type="button"
            onClick={handleOpenAddModal}
            disabled={categories.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-wider transition-all duration-200 shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Tác Phẩm</span>
          </button>}
        </div>
      </div>

      {/* Initial Load Error */}
      {categoryError && (
        <div role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
          {categoryError}
        </div>
      )}
      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={refreshDashboard}
            className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer self-start sm:self-auto"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Check className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 Stat KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E4E4E7] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#71717A]">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Tổng giá trị đơn</span>
            <div className="w-8 h-8 rounded-full bg-[#C5A880]/15 text-[#C5A880] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-serif font-bold text-[#121212] break-words">
            {orderData ? formatCurrency(orderData.totalOrderValue) : '—'}
          </div>
          <p className="text-[10px] text-[#71717A]">Tính trên toàn bộ đơn hàng</p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E4E4E7] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#71717A]">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Đơn Hàng</span>
            <div className="w-8 h-8 rounded-full bg-[#2A4843]/10 text-[#2A4843] flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-serif font-bold text-[#121212]">
            {orderData?.totalOrderCount ?? '—'}
          </div>
          <p className="text-[10px] text-[#71717A]">Từ API quản trị</p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E4E4E7] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#71717A]">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Tác Phẩm</span>
            <div className="w-8 h-8 rounded-full bg-[#121212] text-[#C5A880] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-serif font-bold text-[#121212]">
            {products.length}
          </div>
          <p className="text-[10px] text-[#71717A]">{totalVariants} biến thể đã nạp</p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E4E4E7] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#71717A]">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Tổng Tồn Kho</span>
            <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-serif font-bold text-[#121212]">
            {totalStockCount}
          </div>
          <p className="text-[10px] text-[#71717A]">Đơn vị theo biến thể</p>
        </div>
      </div>

      {activeTab === 'customers' && <AdminCustomersPanel />}

      {/* TAB 1: KHO HÀNG & QUẢN LÝ BIẾN THỂ SIZE / MÀU */}
      {activeTab === 'inventory' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Tìm tác phẩm theo tên hoặc thương hiệu..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-[#E4E4E7] rounded-full focus:outline-none focus:ring-2 focus:ring-[#C5A880] text-[#121212]"
              />
            </div>
            <span className="text-[11px] text-[#71717A]">
              Hiện chỉ hỗ trợ sửa tồn kho biến thể; chưa có API sửa size/màu/giá/ảnh biến thể.
            </span>
          </div>

          <div className="rounded-3xl bg-white border border-[#E4E4E7] overflow-hidden shadow-xs divide-y divide-[#E4E4E7]">
            {filteredProducts.length === 0 ? (
              <div className="p-10 sm:p-14 text-center space-y-2">
                <Package className="w-8 h-8 text-[#A1A1AA] mx-auto" />
                <p className="text-sm font-serif text-[#121212]">
                  {products.length === 0
                    ? 'Chưa có tác phẩm nào trong kho quản trị'
                    : 'Không tìm thấy tác phẩm phù hợp'}
                </p>
                <p className="text-xs text-[#71717A]">
                  {products.length === 0
                    ? 'Nhấn "Thêm Tác Phẩm" để tạo sản phẩm đầu tiên hoặc kiểm tra kết nối backend.'
                    : 'Hãy thử từ khóa tìm kiếm khác.'}
                </p>
              </div>
            ) : (
              filteredProducts.map((p) => {
                const isExpanded = expandedProduct === p.id;
                const isLoadingThis = loadingVariants[p.id];
                const variantError = variantLoadErrors[p.id];
                const productStock = getProductTotalStock(p);
                const isInactive = p.status === 'INACTIVE';

                return (
                  <div key={p.id} className="transition-colors">
                    {/* Hàng sản phẩm cha */}
                    <div
                      onClick={() => handleToggleExpand(p.id)}
                      className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 hover:bg-[#FAFAFA] cursor-pointer ${
                        isInactive ? 'opacity-75 bg-[#FAFAFA]/60' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                        <img
                          src={p.imageUrl || LUXURY_FALLBACK_IMG}
                          alt={p.name}
                          className="w-14 h-16 sm:w-16 sm:h-20 rounded-xl object-cover border border-[#E4E4E7] shrink-0"
                        />
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-semibold text-[#C5A880] uppercase tracking-wider">
                              {p.brand || 'Bespoke Atelier'}
                            </span>
                            <span className="text-[10px] text-[#71717A] bg-[#F4F4F5] px-2 py-0.5 rounded-full">
                              {p.categoryName || p.category?.name || 'Haute Couture'}
                            </span>
                            {p.status && (
                              <span
                                className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                  isInactive
                                    ? 'bg-zinc-100 text-zinc-600 border-zinc-300'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                              >
                                {p.status}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm sm:text-base font-serif font-semibold text-[#121212] break-words">
                            {p.name}
                          </h3>
                          <p className="text-xs text-[#71717A]">
                            Giá: <strong>{formatCurrency(p.price)}</strong> •{' '}
                            {p.variants?.length ? `${p.variants.length} biến thể` : 'Chưa có biến thể'} •{' '}
                            <span
                              className={`font-semibold ${
                                productStock > 10
                                  ? 'text-[#2A4843]'
                                  : productStock > 0
                                  ? 'text-amber-700'
                                  : 'text-red-600'
                              }`}
                            >
                              Tồn: {productStock}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 shrink-0">
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => handleOpenEditModal(e, p)}
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E4E4E7] hover:border-[#121212] hover:bg-white text-[#71717A] hover:text-[#121212] transition-colors cursor-pointer text-[11px]"
                            title="Chỉnh sửa thông tin tác phẩm"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span className="sm:hidden">Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => openVisibilityModal(e, p)}
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E4E4E7] hover:border-amber-500 hover:bg-amber-50 text-[#71717A] hover:text-amber-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer text-[11px]"
                            title={isInactive ? 'Mở bán lại' : 'Ẩn tác phẩm (chuyển sang INACTIVE)'}
                          >
                            {isInactive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            <span className={isInactive ? '' : 'sm:hidden'}>{isInactive ? 'Mở bán lại' : 'Ẩn'}</span>
                          </button>
                        </div>

                        <div className="p-2 rounded-full hover:bg-white text-[#71717A]">
                          {isLoadingThis ? (
                            <Loader2 className="w-5 h-5 animate-spin text-[#C5A880]" />
                          ) : isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-[#121212]" />
                          ) : (
                            <ChevronRight className="w-5 h-5" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Vùng mở rộng: Quản lý biến thể Size / Màu / Tồn kho */}
                    {isExpanded && (
                      <div className="p-4 sm:p-6 bg-[#FAFAFA] border-t border-[#E4E4E7] space-y-4 animate-fadeIn">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#121212] flex items-center gap-2">
                              <span>Chi Tiết Biến Thể ({p.variants?.length || 0})</span>
                              {isLoadingThis && (
                                <span className="text-[10px] text-[#C5A880] font-normal lowercase">
                                  (Đang nạp từ backend...)
                                </span>
                              )}
                            </h4>
                            <span className="text-[11px] text-[#71717A] block">
                              Nhập tồn kho (số nguyên không âm) rồi bấm lưu. Chỉ xóa được biến thể chưa có trong giỏ hoặc đơn hàng.
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenAddVariantModal(p.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer self-start sm:self-auto shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm Biến Thể</span>
                          </button>
                        </div>

                        {variantError && (
                          <div
                            role="alert"
                            className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{variantError}</span>
                          </div>
                        )}

                        {p.variants && p.variants.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {p.variants.map((v) => {
                              const isSavingThis = savingStockId === v.id;
                              return (
                                <div
                                  key={v.id}
                                  className="p-3.5 rounded-xl bg-white border border-[#E4E4E7] shadow-2xs flex flex-wrap items-center justify-between gap-3"
                                >
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="px-2 py-0.5 rounded-md bg-[#121212] text-white text-[10px] font-bold">
                                        Size {v.sizeName}
                                      </span>
                                      <span className="text-xs font-medium text-[#121212] truncate">
                                        {v.colorName}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-[#71717A] block truncate">
                                      SKU: {v.sku || `#VAR-${v.id}`}
                                      {Number(v.additionalPrice) > 0
                                        ? ` · +${formatCurrency(v.additionalPrice)}`
                                        : ''}
                                    </span>
                                  </div>

                                  {v.canDelete !== true && (
                                    <span className="text-xs text-[#71717A]">
                                      {v.deleteBlockedReason || 'Chưa xác định được quyền xóa biến thể.'}
                                    </span>
                                  )}
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <input
                                      type="number"
                                      min="0"
                                      step="1"
                                      aria-label={`Tồn kho ${v.sizeName} ${v.colorName}`}
                                      value={stockInputs[v.id] ?? v.stockQuantity}
                                      onChange={(e) =>
                                        setStockInputs((prev) => ({
                                          ...prev,
                                          [v.id]: e.target.value,
                                        }))
                                      }
                                      className="w-16 px-2 py-1.5 text-xs text-center border border-[#E4E4E7] rounded-lg font-bold text-[#121212] focus:outline-none focus:ring-1 focus:ring-[#C5A880]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveStock(v.id)}
                                      disabled={isSavingThis}
                                      className={`p-2 rounded-lg text-white transition-colors cursor-pointer shadow-xs disabled:opacity-50 ${
                                        savedSuccess === v.id
                                          ? 'bg-[#2A4843]'
                                          : 'bg-[#121212] hover:bg-[#C5A880] hover:text-[#121212]'
                                      }`}
                                      title="Lưu tồn kho"
                                      aria-label="Lưu tồn kho"
                                    >
                                      {isSavingThis ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : savedSuccess === v.id ? (
                                        <Check className="w-3.5 h-3.5 text-[#C5A880]" />
                                      ) : (
                                        <Save className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenDeleteVariantModal(p.id, v)}
                                      disabled={v.canDelete !== true}
                                      className="p-2 rounded-lg text-[#71717A] hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                                      title={v.deleteBlockedReason || 'Xóa biến thể'}
                                      aria-label={`Xóa biến thể ${v.sizeName} / ${v.colorName}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : !isLoadingThis && !variantError ? (
                          <div className="p-6 rounded-2xl bg-white border border-[#E4E4E7] text-center space-y-3">
                            <p className="text-xs text-[#71717A]">
                              Tác phẩm này hiện chưa có biến thể Size/Màu sắc nào.
                            </p>
                            <button
                              type="button"
                              onClick={() => handleOpenAddVariantModal(p.id)}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Tạo Biến Thể Đầu Tiên</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: QUẢN LÝ ĐƠN HÀNG */}
      {activeTab === 'orders' && (
        <section className="space-y-4" aria-label="Quản lý đơn hàng">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <label htmlFor="admin-order-group">Trạng thái</label>
              <select
                id="admin-order-group"
                className="rounded-lg border bg-white px-3 py-2"
                value={orderGroup}
                onChange={(event) => {
                  setOrderGroup(event.target.value);
                  setOrderPage(0);
                }}
              >
                <option value="ALL">Tất cả</option>
                <option value="IN_PROGRESS">Đang xử lý</option>
                <option value="DELIVERED">Đã giao</option>
                <option value="CANCELLED">Đã hủy</option>
              </select>
            </div>
            {!orderLoading && !orderError && <p className="text-sm text-[#71717A]">{orderData.orders.totalElements} đơn hàng</p>}
          </div>
          <div className="rounded-3xl bg-white border border-[#E4E4E7] overflow-hidden shadow-xs divide-y divide-[#E4E4E7]">
            {orderLoading ? (
              <p role="status" className="p-6 text-sm text-[#71717A]">Đang tải đơn hàng…</p>
            ) : orderError ? (
              <div className="flex flex-wrap items-center gap-3 p-6">
                <p role="alert" className="text-sm text-red-700">{orderError}</p>
                <Button variant="outline" size="sm" onClick={reloadOrders}>Thử lại</Button>
              </div>
            ) : orders.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Package className="w-8 h-8 text-[#A1A1AA] mx-auto" />
                <p className="text-sm font-serif text-[#121212]">Không có đơn hàng trong nhóm này.</p>
              </div>
            ) : (
              orders.map((order) => {
                const isUpdatingThis = updatingOrderId === order.id;
                const cannotAdvanceBankTransfer =
                  order.paymentMethod === 'BANK_TRANSFER' && order.paymentStatus !== 'PAID';
                const isClosed = ['CANCELLED', 'REFUND_REQUIRED', 'DELIVERED', 'COMPLETED'].includes(order.status);

                return (
                  <div key={order.id} className="p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs sm:text-sm font-bold text-[#121212] bg-[#FAFAFA] px-3 py-1 rounded-md border border-[#E4E4E7]">
                          {order.orderCode || `#BESPOKE-${order.id}`}
                        </span>
                        <span
                          className={`px-3 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase border ${
                            order.status === 'DELIVERED' || order.status === 'COMPLETED'
                              ? 'bg-[#2A4843]/15 text-[#2A4843] border-[#2A4843]/30'
                              : order.status === 'SHIPPING'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : order.status === 'CONFIRMED'
                              ? 'bg-[#C5A880]/20 text-[#8F7249] border-[#C5A880]/40'
                              : order.status === 'CANCELLED'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {order.status}
                        </span>
                        {order.paymentStatus && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${getPaymentStatusStyle(
                              order.paymentStatus
                            )}`}
                          >
                            Thanh toán: {order.paymentStatus}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.id, 'CONFIRMED')}
                          disabled={isUpdatingThis || isClosed || order.status === 'CONFIRMED' || cannotAdvanceBankTransfer}
                          className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[#121212] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Xác Nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.id, 'SHIPPING')}
                          disabled={isUpdatingThis || isClosed || order.status === 'SHIPPING' || cannotAdvanceBankTransfer}
                          className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[#121212] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Giao Hàng
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.id, 'DELIVERED')}
                          disabled={isUpdatingThis || isClosed || cannotAdvanceBankTransfer}
                          className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider bg-[#2A4843] text-white hover:bg-[#121212] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Đã Giao
                        </button>
                        {order.status === 'REFUND_REQUIRED' && order.paymentStatus === 'REFUND_REQUIRED' && (
                          <button
                            type="button"
                            onClick={() => openRefundModal(order)}
                            disabled={isUpdatingThis}
                            className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider bg-orange-700 text-white hover:bg-orange-800 disabled:opacity-40 cursor-pointer"
                          >
                            Ghi nhận đã hoàn tiền
                          </button>
                        )}
                        {!['CANCELLED', 'REFUND_REQUIRED', 'DELIVERED', 'COMPLETED'].includes(order.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(order);
                              setCancelError('');
                            }}
                            disabled={isUpdatingThis}
                            className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                          >
                            Hủy đơn
                          </button>
                        )}
                        {isUpdatingThis && <Loader2 className="w-4 h-4 animate-spin text-[#C5A880]" />}
                      </div>
                    </div>

                    {cannotAdvanceBankTransfer && order.paymentStatus !== 'REFUND_REQUIRED' && order.paymentStatus !== 'REFUNDED' && (
                      <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                        Đơn chuyển khoản chưa đạt trạng thái PAID — chưa thể xác nhận/giao hàng từ giao diện.
                      </p>
                    )}
                    {order.paymentStatus === 'REFUND_REQUIRED' && (
                      <p className="text-[11px] text-orange-800 bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                        Đơn đang chờ hoàn tiền thủ công. Chỉ xác nhận sau khi đã đối chiếu giao dịch hoàn tiền ngoài hệ thống.
                      </p>
                    )}
                    {order.paymentStatus === 'REFUNDED' && (
                      <p className="text-[11px] text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                        Đã ghi nhận tham chiếu hoàn tiền: {order.refundReference || 'không có mã'}. Đây là thông tin nhân viên nhập, không phải xác nhận từ ngân hàng.
                      </p>
                    )}

                    {/* Thông tin khách hàng & địa chỉ */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-xs bg-[#FAFAFA] p-4 rounded-xl border border-[#E4E4E7]">
                      <div>
                        <span className="text-[#71717A] block">Khách hàng:</span>
                        <strong className="text-[#121212]">{order.receiverName}</strong> ({order.receiverPhone})
                      </div>
                      <div>
                        <span className="text-[#71717A] block">Địa chỉ nhận:</span>
                        <span className="text-[#121212] break-words block">{order.shippingAddress}</span>
                      </div>
                      <div>
                        <span className="text-[#71717A] block">Tổng thanh toán:</span>
                        <strong className="text-base font-serif text-[#121212]">
                          {formatCurrency(order.totalAmount)}
                        </strong>{' '}
                        <span className="text-[10px] text-[#71717A]">({order.paymentMethod})</span>
                      </div>
                    </div>

                    {/* Danh sách items snapshot */}
                    <div className="space-y-1.5 pl-3 border-l-2 border-[#C5A880]">
                      {order.items?.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap justify-between items-center gap-2 text-xs text-[#71717A]"
                        >
                          <span>
                            • <strong>{item.productName}</strong> ({item.sizeName} - {item.colorName}) × {item.quantity}
                          </span>
                          <span className="font-semibold text-[#121212]">
                            {formatCurrency(item.subtotal || item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {!orderLoading && !orderError && orderData.orders.totalPages > 0 && (
            <nav className="flex flex-wrap items-center justify-end gap-2" aria-label="Phân trang đơn hàng">
              <Button variant="outline" size="sm" disabled={orderPage === 0}
                onClick={() => setOrderPage(orderPage - 1)}>Trang trước</Button>
              <span className="text-sm">Trang {orderPage + 1} / {orderData.orders.totalPages}</span>
              <Button variant="outline" size="sm" disabled={orderData.orders.last}
                onClick={() => setOrderPage(orderPage + 1)}>Trang sau</Button>
            </nav>
          )}
        </section>
      )}

      {activeTab === 'payments' && (
          /* Reconciliation Section (Read-only per AFS-001/AFS-005) */
          <section className="rounded-3xl bg-white border border-[#E4E4E7] overflow-hidden shadow-xs">
            <div className="p-5 border-b border-[#E4E4E7]">
              <h2 className="font-serif text-lg text-[#121212]">
                Giao dịch chuyển khoản cần đối soát ({paymentReconciliation.length})
              </h2>
              <p className="text-xs text-[#71717A] mt-1">
                Chỉ đọc: danh sách giao dịch SePay backend chưa tự ghép hoặc cần kiểm tra thủ công. Chưa có API xử lý thủ công.
              </p>
            </div>
            {reconciliationError ? (
              <div role="alert" className="p-5 text-xs text-red-700 bg-red-50 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{reconciliationError}</span>
              </div>
            ) : paymentReconciliation.length === 0 ? (
              <p className="p-6 text-xs text-[#71717A]">Không có giao dịch cần đối soát.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAFA] text-[#71717A]">
                    <tr>
                      {['Mã tham chiếu', 'Mã giao dịch SePay', 'Đơn hàng', 'Số tiền', 'Nội dung', 'Thời gian nhận'].map(
                        (label) => (
                          <th key={label} className="px-4 py-3 font-semibold whitespace-nowrap">
                            {label}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {paymentReconciliation.map((transaction) => (
                      <tr key={transaction.transactionId} className="text-[#121212]">
                        <td className="px-4 py-3 font-mono whitespace-nowrap">
                          {transaction.paymentReference || transaction.paymentCode || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{transaction.sepayTransactionId || '—'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{transaction.orderId || 'Chưa ghép'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatCurrency(transaction.transferAmount || 0)}
                        </td>
                        <td className="px-4 py-3 max-w-xs truncate" title={transaction.content}>
                          {transaction.content || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {transaction.receivedAt ? new Date(transaction.receivedAt).toLocaleString('vi-VN') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
      )}

      {/* MODAL THÊM TÁC PHẨM MỚI */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="rounded-3xl bg-white border border-[#E4E4E7] p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C5A880]" />
                <h3 className="text-lg font-serif font-semibold text-[#121212]">
                  Thêm Tác Phẩm May Đo Mới
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#121212] cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
                Theo API hiện tại, khi tạo sản phẩm hệ thống tự thêm biến thể M / Đen Onyx với tồn kho 15. Hãy kiểm tra và chỉnh tồn kho sau khi tạo.
              </p>
              <div className="space-y-1">
                <label className="font-semibold text-[#121212]">Tên tác phẩm *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Đầm Dạ Hội Lụa Đính Pha Lê"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Danh mục *</label>
                  <select
                    value={newProduct.categoryId}
                    disabled={categories.length === 0}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, categoryId: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  >
                    {categories.length === 0 && <option value="">Không tải được danh mục</option>}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Thương hiệu</label>
                  <input
                    type="text"
                    value={newProduct.brand}
                    onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Giá niêm yết (VNĐ) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={newProduct.price}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, price: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Chất liệu</label>
                  <input
                    type="text"
                    value={newProduct.material}
                    onChange={(e) => setNewProduct({ ...newProduct, material: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Phong cách</label>
                  <input
                    type="text"
                    value={newProduct.style}
                    onChange={(e) => setNewProduct({ ...newProduct, style: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Dịp sử dụng</label>
                  <input
                    type="text"
                    value={newProduct.occasion}
                    onChange={(e) => setNewProduct({ ...newProduct, occasion: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <ImageUploader
                value={newProduct.imageUrl}
                onChange={(url) => setNewProduct({ ...newProduct, imageUrl: url })}
                label="Hình ảnh tác phẩm (Tải từ máy / Presets / URL)"
              />

              <div className="space-y-1">
                <label className="font-semibold text-[#121212]">Mô tả may đo</label>
                <textarea
                  rows="3"
                  placeholder="Mô tả chi tiết kỹ thuật may và nguồn gốc vải..."
                  value={newProduct.description}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212] resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={submittingProduct}
                  className="px-5 py-2.5 rounded-full border border-[#E4E4E7] text-[#71717A] hover:bg-[#F4F4F5] text-xs font-semibold cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={submittingProduct}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-wider transition-colors shadow-md cursor-pointer disabled:opacity-50"
                >
                  {submittingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submittingProduct ? 'Đang lưu...' : 'Lưu Tác Phẩm'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SỬA TÁC PHẨM */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="rounded-3xl bg-white border border-[#E4E4E7] p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#C5A880]" />
                <h3 className="text-lg font-serif font-semibold text-[#121212]">
                  Chỉnh Sửa Tác Phẩm May Đo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#121212] cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditProduct} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-[#121212]">Tên tác phẩm *</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Danh mục *</label>
                  <select
                    value={categories.length ? editingProduct.categoryId : ''}
                    disabled={categories.length === 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        categoryId: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  >
                    {categories.length === 0 && <option value="">Không tải được danh mục</option>}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Thương hiệu</label>
                  <input
                    type="text"
                    value={editingProduct.brand || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, brand: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Giá niêm yết (VNĐ) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Chất liệu</label>
                  <input
                    type="text"
                    value={editingProduct.material}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, material: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Phong cách</label>
                  <input
                    type="text"
                    value={editingProduct.style}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, style: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Dịp sử dụng</label>
                  <input
                    type="text"
                    value={editingProduct.occasion}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, occasion: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <ImageUploader
                value={editingProduct.imageUrl}
                onChange={(url) => setEditingProduct({ ...editingProduct, imageUrl: url })}
                label="Cập nhật hình ảnh (Tải file / Mẫu / URL)"
              />

              <div className="space-y-1">
                <label className="font-semibold text-[#121212]">Mô tả may đo</label>
                <textarea
                  rows="3"
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212] resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  disabled={submittingProduct}
                  className="px-5 py-2.5 rounded-full border border-[#E4E4E7] text-[#71717A] hover:bg-[#F4F4F5] text-xs font-semibold cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={submittingProduct}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-wider transition-colors shadow-md cursor-pointer disabled:opacity-50"
                >
                  {submittingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submittingProduct ? 'Đang cập nhật...' : 'Cập Nhật Tác Phẩm'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Xác nhận thay đổi trạng thái bán */}
      {visibilityTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="rounded-3xl bg-white border border-[#E4E4E7] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <EyeOff className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-serif font-bold text-[#121212]">
                {visibilityAction}
              </h3>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Thao tác này sẽ chuyển tác phẩm{' '}
                <strong className="text-[#121212]">"{visibilityTarget.name}"</strong> sang trạng
                thái <strong>{reopening ? 'đang bán' : 'đã ẩn'}</strong>.
              </p>
            </div>
            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {modalError}
              </div>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVisibilityTarget(null)}
                disabled={savingVisibility}
                className="px-5 py-2.5 rounded-full border border-[#E4E4E7] text-xs font-semibold text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={saveVisibility}
                disabled={savingVisibility}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-600 text-white hover:bg-amber-700 text-xs font-semibold uppercase tracking-wider transition-colors shadow-md cursor-pointer disabled:opacity-50"
              >
                {savingVisibility && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác nhận</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM BIẾN THỂ MỚI CHO TÁC PHẨM */}
      {variantModalProductId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="rounded-3xl bg-white border border-[#E4E4E7] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#C5A880]" />
                <h3 className="text-base font-serif font-semibold text-[#121212]">
                  Thêm Biến Thể Size / Màu Mới
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVariantModalProductId(null)}
                className="p-1 rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#121212] cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {matchingExistingVariant && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Biến thể <strong>Size {matchingExistingVariant.sizeName} / {matchingExistingVariant.colorName}</strong>{' '}
                  đã tồn tại (tồn hiện tại: {matchingExistingVariant.stockQuantity}). Tạm khóa tạo trùng vì
                  backend hiện ghi đè tồn kho, giá phụ và ảnh; đang chờ quy tắc dữ liệu.
                </span>
              </div>
            )}

            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveNewVariant} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Kích cỡ (Size) *</label>
                  <select
                    value={newVariantData.sizeName}
                    onChange={(e) =>
                      setNewVariantData({ ...newVariantData, sizeName: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212] font-semibold"
                  >
                    {SIZE_OPTIONS.map((sz) => (
                      <option key={sz} value={sz}>
                        Size {sz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Màu sắc may đo *</label>
                  <select
                    value={newVariantData.colorName}
                    onChange={(e) =>
                      setNewVariantData({ ...newVariantData, colorName: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  >
                    {COLOR_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Số lượng tồn kho *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={newVariantData.stockQuantity}
                    onChange={(e) =>
                      setNewVariantData({ ...newVariantData, stockQuantity: e.target.value })
                    }
                    className="w-full px-3.5 py-2 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212] font-bold text-center"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#121212]">Phụ phí (VNĐ)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={newVariantData.additionalPrice}
                    onChange={(e) =>
                      setNewVariantData({ ...newVariantData, additionalPrice: e.target.value })
                    }
                    className="w-full px-3.5 py-2 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl focus:ring-1 focus:ring-[#C5A880] text-[#121212]"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => setVariantModalProductId(null)}
                  disabled={submittingVariant}
                  className="px-4 py-2 rounded-full border border-[#E4E4E7] text-[#71717A] hover:bg-[#F4F4F5] text-xs font-semibold cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={submittingVariant || Boolean(matchingExistingVariant)}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#121212] text-white hover:bg-[#C5A880] hover:text-[#121212] text-xs font-semibold uppercase tracking-wider transition-colors shadow-md cursor-pointer disabled:opacity-50"
                >
                  {submittingVariant && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {submittingVariant
                      ? 'Đang lưu...'
                      : matchingExistingVariant
                      ? 'Biến Thể Đã Tồn Tại'
                      : 'Tạo Biến Thể'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-labelledby="cancel-order-title" className="rounded-3xl bg-white p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 id="cancel-order-title" className="text-lg font-serif font-semibold text-[#121212]">
              Hủy đơn {cancelTarget.orderCode || `#${cancelTarget.id}`}?
            </h3>
            <p className="text-xs text-[#71717A] leading-relaxed">
              {cancelTarget.paymentMethod === 'BANK_TRANSFER' && cancelTarget.paymentStatus === 'PAID'
                ? 'Đơn đã thanh toán sẽ chuyển sang chờ hoàn tiền. Cần hoàn tiền ngoài hệ thống và ghi nhận tham chiếu trước khi đóng đơn; thao tác này không tự chuyển tiền.'
                : 'Hủy trước khi giao sẽ trả tồn kho theo xử lý của backend. Vui lòng kiểm tra đơn và giao dịch liên quan trước khi xác nhận.'}
            </p>
            {cancelError && <p role="alert" className="text-xs text-red-700 bg-red-50 p-3 rounded-xl">{cancelError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} disabled={cancellingOrder} className="px-4 py-2 rounded-full border border-[#E4E4E7] text-xs cursor-pointer">Giữ đơn</button>
              <button type="button" onClick={handleCancelOrder} disabled={cancellingOrder} className="px-4 py-2 rounded-full bg-red-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {cancellingOrder ? 'Đang xử lý...' : 'Xác nhận hủy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form role="dialog" aria-modal="true" aria-labelledby="refund-title" onSubmit={handleConfirmRefund} className="rounded-3xl bg-white p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 id="refund-title" className="text-lg font-serif font-semibold text-[#121212]">
              Ghi nhận hoàn tiền đơn {refundTarget.orderCode || `#${refundTarget.id}`}
            </h3>
            <p className="text-xs text-[#71717A] leading-relaxed">
              Chỉ ghi nhận sau khi bạn đã hoàn tiền và đối chiếu giao dịch ngoài hệ thống. Thao tác này không tự chuyển tiền hoặc xác minh với ngân hàng.
            </p>
            <label className="block text-xs font-semibold text-[#121212] space-y-1">
              <span>Mã tham chiếu giao dịch hoàn tiền *</span>
              <input value={refundReference} onChange={(event) => setRefundReference(event.target.value)} maxLength={100} required className="w-full px-3 py-2.5 border border-[#E4E4E7] rounded-xl font-normal" />
            </label>
            <label className="flex items-start gap-2 text-xs text-[#121212]">
              <input type="checkbox" checked={refundConfirmed} onChange={(event) => setRefundConfirmed(event.target.checked)} className="mt-0.5" />
              <span>Tôi xác nhận tiền đã được hoàn ngoài hệ thống và mã tham chiếu trên là đúng.</span>
            </label>
            {refundError && <p role="alert" className="text-xs text-red-700 bg-red-50 p-3 rounded-xl">{refundError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} disabled={confirmingRefund} className="px-4 py-2 rounded-full border border-[#E4E4E7] text-xs cursor-pointer">Đóng</button>
              <button type="submit" disabled={confirmingRefund || !refundConfirmed || !refundReference.trim()} className="px-4 py-2 rounded-full bg-orange-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {confirmingRefund ? 'Đang ghi nhận...' : 'Ghi nhận đã hoàn tiền'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL XÁC NHẬN XÓA VẬT LÝ BIẾN THỂ */}
      {deletingVariantTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="rounded-3xl bg-white border border-[#E4E4E7] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-serif font-bold text-[#121212]">
                Xác Nhận Xóa Vật Lý Biến Thể
              </h3>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Bạn sắp xóa vật lý biến thể{' '}
                <strong className="text-[#121212]">
                  Size {deletingVariantTarget.variant.sizeName} / {deletingVariantTarget.variant.colorName}
                </strong>{' '}
                (#{deletingVariantTarget.variant.id}). Thao tác này không thể hoàn tác.
              </p>
            </div>
            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {modalError}
              </div>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingVariantTarget(null)}
                disabled={isDeletingVariant}
                className="px-5 py-2.5 rounded-full border border-[#E4E4E7] text-xs font-semibold text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVariant}
                disabled={isDeletingVariant}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 text-white hover:bg-red-700 text-xs font-semibold uppercase tracking-wider transition-colors shadow-md cursor-pointer disabled:opacity-50"
              >
                {isDeletingVariant && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xóa Biến Thể</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AdminShell>
  );
};

export default AdminDashboardPage;
