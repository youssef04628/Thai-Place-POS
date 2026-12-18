import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from '@/lib/PageNotFound';
import { POSProvider } from '@/contexts/POSContext';
import StaffLogin from '@/pages/StaffLogin';
import POSTerminal from '@/pages/POSTerminal';
import OrderHistory from '@/pages/OrderHistory';
import StaffManagement from '@/pages/StaffManagement';
import TableMap from '@/pages/TableMap';
import ManagerDashboard from '@/pages/ManagerDashboard';
function App() {
  return (
    <QueryClientProvider client={queryClientInstance}>
      <Router>
        <POSProvider>
          <Routes>
            <Route path="/" element={<StaffLogin />} />
            <Route path="/pos" element={<POSTerminal />} />
            <Route path="/orders" element={<OrderHistory />} />
            <Route path="/manage" element={<StaffManagement />} />
            <Route path="/tables" element={<TableMap />} />
            <Route path="/manager" element={<ManagerDashboard />} />
            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </POSProvider>
      </Router>
      <Toaster />
    </QueryClientProvider>
  )
}
export default App
