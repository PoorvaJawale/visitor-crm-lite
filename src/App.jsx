import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AddVisitor } from './pages/Gatekeeper/AddVisitor';
import { Dashboard } from './pages/Gatekeeper/Dashboard';
import { GatekeeperAuth } from './pages/Gatekeeper/GatekeeperAuth';
import { LandingPage } from './pages/LandingPage';
import { FlatsDirectory } from './pages/Gatekeeper/FlatsDirectory';
import { HelperLogs } from './pages/Gatekeeper/HelperLogs';
import { VehicleLogs } from './pages/Gatekeeper/VehicleLogs';
import { ActiveVisitors } from './pages/Gatekeeper/ActiveVisitors';
import { ResidentAuth } from './pages/Resident/ResidentAuth';
import { ResidentDashboard } from './pages/Resident/ResidentDashboard';
import { NotificationAlert } from './pages/Resident/NotificationAlert';
import { HelperCalendar } from './pages/Resident/HelperCalendar';
import { ManageVehicles } from './pages/Resident/ManageVehicles';
import { CallInterface } from './components/CallInterface';
import { History } from './pages/History';

function App() {
  return (
    <Router>
      <CallInterface />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        
        {/* Gatekeeper Routes */}
        <Route path="/gatekeeper/auth" element={<GatekeeperAuth />} />
        <Route path="/gatekeeper" element={<Dashboard />} />
        <Route path="/gatekeeper/add" element={<AddVisitor />} />
        <Route path="/gatekeeper/flats" element={<FlatsDirectory />} />
        <Route path="/gatekeeper/history" element={<History />} />
        <Route path="/gatekeeper/helpers" element={<HelperLogs />} />
        <Route path="/gatekeeper/vehicles" element={<VehicleLogs />} />
        <Route path="/gatekeeper/active-visitors" element={<ActiveVisitors />} />
        
        {/* Resident Routes */}
        <Route path="/resident" element={<ResidentAuth />} />
        <Route path="/resident/dash" element={<ResidentDashboard />} />
        <Route path="/resident/alert/:visitorId" element={<NotificationAlert />} />
        <Route path="/resident/helpers" element={<HelperCalendar />} />
        <Route path="/resident/vehicles" element={<ManageVehicles />} />
      </Routes>
    </Router>
  );
}

export default App;
