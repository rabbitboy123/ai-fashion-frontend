import { Link } from 'react-router-dom';
import { ArrowLeft, CreditCard, Package, ShoppingBag, Users } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';

const menu = [
  { id: 'inventory', label: 'Sản phẩm & tồn kho', icon: ShoppingBag },
  { id: 'orders', label: 'Đơn hàng', icon: Package },
  { id: 'customers', label: 'Khách hàng', icon: Users },
  { id: 'payments', label: 'Đối soát thanh toán', icon: CreditCard },
];

function AdminNavigation({ activeSection, onSectionChange }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const select = (section) => {
    onSectionChange(section);
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar variant="sidebar" collapsible="offcanvas" className="top-20 h-[calc(100svh-5rem)] border-r border-[#E4E4E7]">
      <SidebarHeader className="border-b border-[#E4E4E7] p-5">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#B5976F]">AI Fashion Shop</span>
        <span className="font-serif text-xl text-[#121212]">Quản trị cửa hàng</span>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Quản lý</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menu.map(({ id, label, icon: Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    type="button"
                    isActive={activeSection === id}
                    onClick={() => select(id)}
                    className="h-10 text-sm data-[active=true]:bg-[#2A4843] data-[active=true]:text-white"
                  >
                    <Icon className="size-4" />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-[#E4E4E7] p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link to="/products"><ArrowLeft className="size-4" /><span>Về gian hàng</span></Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

export default function AdminShell({ activeSection, onSectionChange, children }) {
  return (
    <SidebarProvider className="min-h-[80vh] bg-[#FAFAFA]">
      <AdminNavigation activeSection={activeSection} onSectionChange={onSectionChange} />
      <SidebarInset className="min-w-0 bg-[#FAFAFA]">
        <div className="sticky top-0 z-20 flex h-12 items-center border-b border-[#E4E4E7] bg-white/95 px-4 backdrop-blur-sm">
          <SidebarTrigger aria-label="Mở hoặc đóng thanh quản trị" />
          <span className="ml-3 text-xs font-semibold uppercase tracking-wider text-[#71717A]">Khu vực quản trị</span>
        </div>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
