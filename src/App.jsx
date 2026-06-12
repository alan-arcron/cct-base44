import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ResearchQueue from './pages/ResearchQueue.jsx';
import InternalDashboard from './pages/InternalDashboard.jsx';
import DashboardMasterAdmin from './pages/DashboardMasterAdmin.jsx';
import DashboardAdmin from './pages/DashboardAdmin.jsx';
import DashboardCRM from './pages/DashboardCRM.jsx';
import DashboardResearcher from './pages/DashboardResearcher.jsx';

import DashboardCompliance from './pages/DashboardCompliance.jsx';

import InternalComplianceLibrary from './pages/InternalComplianceLibrary.jsx';
import ResearchToolkit from './pages/ResearchToolkit.jsx';
import CRMClients from './pages/CRMClients.jsx';
import CRMProjects from './pages/CRMProjects.jsx';
import CRMEscalations from './pages/CRMEscalations.jsx';
import CRMApprovals from './pages/CRMApprovals.jsx';
import CRMMailingQueue from './pages/CRMMailingQueue.jsx';
import CRMTeamPerformance from './pages/CRMTeamPerformance.jsx';

import CountyLibrary from './pages/CountyLibrary.jsx';
import CountyProfile from './pages/CountyProfile.jsx';
import AdminProcessingQueue from './pages/AdminProcessingQueue.jsx';
import ComplianceProcessing from './pages/ComplianceProcessing.jsx';

import AdminClientManagement from './pages/AdminClientManagement.jsx';
import AdminResearchQueue from './pages/AdminResearchQueue.jsx';
import AdminAssignmentCenter from './pages/AdminAssignmentCenter.jsx';
import AdminProjects from './pages/AdminProjects.jsx';
import AdminComplianceReview from './pages/AdminComplianceReview.jsx';
import AdminMailingQueue from './pages/AdminMailingQueue.jsx';
import AdminParties from './pages/AdminParties.jsx';
import AdminActivityLog from './pages/AdminActivityLog.jsx';
import AdminReports from './pages/AdminReports.jsx';
import WorkflowQueue from './pages/WorkflowQueue.jsx';
import ClientProfile from './pages/ClientProfile.jsx';
import DashboardCollections from './pages/DashboardCollections.jsx';
import DashboardAccounting from './pages/DashboardAccounting.jsx';
import DashboardLegal from './pages/DashboardLegal.jsx';
import AgencyAccounting from './pages/AgencyAccounting.jsx';
import ModuleGuard from './components/shared/ModuleGuard.jsx';
import RoleGuard from './components/shared/RoleGuard.jsx';

// Role sets — single source of truth for route-level guards
const AGENCY_ALL    = ['master_admin','admin','crm','researcher','compliance'];
const ADMIN_UP      = ['master_admin','admin'];
const CRM_UP        = ['master_admin','admin','crm'];
const CRM_ONLY      = ['master_admin','admin','crm'];
const RESEARCHER_UP = ['master_admin','admin','crm','researcher'];
const COMPLIANCE_UP = ['master_admin','admin','compliance'];

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <ModuleGuard pageName={path}>
                <Page />
              </ModuleGuard>
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="/ResearchQueue" element={<LayoutWrapper currentPageName="ResearchQueue"><RoleGuard allowedRoles={RESEARCHER_UP}><ResearchQueue /></RoleGuard></LayoutWrapper>} />
      <Route path="/InternalDashboard" element={<LayoutWrapper currentPageName="InternalDashboard"><RoleGuard allowedRoles={AGENCY_ALL}><InternalDashboard /></RoleGuard></LayoutWrapper>} />
      <Route path="/DashboardMasterAdmin" element={<LayoutWrapper currentPageName="DashboardMasterAdmin"><RoleGuard allowedRoles={['master_admin']}><DashboardMasterAdmin /></RoleGuard></LayoutWrapper>} />
      <Route path="/DashboardAdmin" element={<LayoutWrapper currentPageName="DashboardAdmin"><RoleGuard allowedRoles={['master_admin','admin']}><DashboardAdmin /></RoleGuard></LayoutWrapper>} />
      <Route path="/DashboardCRM" element={<LayoutWrapper currentPageName="DashboardCRM"><RoleGuard allowedRoles={CRM_ONLY}><DashboardCRM /></RoleGuard></LayoutWrapper>} />
      <Route path="/DashboardResearcher" element={<LayoutWrapper currentPageName="DashboardResearcher"><RoleGuard allowedRoles={['master_admin','admin','crm','researcher']}><DashboardResearcher /></RoleGuard></LayoutWrapper>} />

      <Route path="/DashboardCompliance" element={<LayoutWrapper currentPageName="DashboardCompliance"><RoleGuard allowedRoles={['master_admin','admin','compliance']}><DashboardCompliance /></RoleGuard></LayoutWrapper>} />

      <Route path="/InternalComplianceLibrary" element={<LayoutWrapper currentPageName="InternalComplianceLibrary"><RoleGuard allowedRoles={AGENCY_ALL}><InternalComplianceLibrary /></RoleGuard></LayoutWrapper>} />
      <Route path="/ResearchToolkit" element={<LayoutWrapper currentPageName="ResearchToolkit"><RoleGuard allowedRoles={RESEARCHER_UP}><ResearchToolkit /></RoleGuard></LayoutWrapper>} />
      <Route path="/CRMClients" element={<LayoutWrapper currentPageName="CRMClients"><RoleGuard allowedRoles={CRM_UP}><CRMClients /></RoleGuard></LayoutWrapper>} />
      <Route path="/CRMProjects" element={<LayoutWrapper currentPageName="CRMProjects"><RoleGuard allowedRoles={CRM_UP}><CRMProjects /></RoleGuard></LayoutWrapper>} />
      <Route path="/CRMEscalations" element={<LayoutWrapper currentPageName="CRMEscalations"><RoleGuard allowedRoles={CRM_UP}><CRMEscalations /></RoleGuard></LayoutWrapper>} />
      <Route path="/CRMApprovals" element={<LayoutWrapper currentPageName="CRMApprovals"><RoleGuard allowedRoles={CRM_UP}><CRMApprovals /></RoleGuard></LayoutWrapper>} />
      <Route path="/CRMMailingQueue" element={<LayoutWrapper currentPageName="CRMMailingQueue"><RoleGuard allowedRoles={CRM_UP}><CRMMailingQueue /></RoleGuard></LayoutWrapper>} />
      <Route path="/CRMTeamPerformance" element={<LayoutWrapper currentPageName="CRMTeamPerformance"><RoleGuard allowedRoles={CRM_UP}><CRMTeamPerformance /></RoleGuard></LayoutWrapper>} />

      <Route path="/CountyLibrary" element={<LayoutWrapper currentPageName="CountyLibrary"><RoleGuard allowedRoles={AGENCY_ALL}><CountyLibrary /></RoleGuard></LayoutWrapper>} />
      <Route path="/CountyProfile" element={<LayoutWrapper currentPageName="CountyProfile"><RoleGuard allowedRoles={AGENCY_ALL}><CountyProfile /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminProcessingQueue" element={<LayoutWrapper currentPageName="AdminProcessingQueue"><RoleGuard allowedRoles={CRM_UP}><AdminProcessingQueue /></RoleGuard></LayoutWrapper>} />
      <Route path="/ComplianceProcessing" element={<LayoutWrapper currentPageName="ComplianceProcessing"><RoleGuard allowedRoles={COMPLIANCE_UP}><ComplianceProcessing /></RoleGuard></LayoutWrapper>} />

      <Route path="/AdminClientManagement" element={<LayoutWrapper currentPageName="AdminClientManagement"><RoleGuard allowedRoles={ADMIN_UP}><AdminClientManagement /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminResearchQueue" element={<LayoutWrapper currentPageName="AdminResearchQueue"><RoleGuard allowedRoles={ADMIN_UP}><AdminResearchQueue /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminAssignmentCenter" element={<LayoutWrapper currentPageName="AdminAssignmentCenter"><RoleGuard allowedRoles={ADMIN_UP}><AdminAssignmentCenter /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminProjects" element={<LayoutWrapper currentPageName="AdminProjects"><RoleGuard allowedRoles={ADMIN_UP}><AdminProjects /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminComplianceReview" element={<LayoutWrapper currentPageName="AdminComplianceReview"><RoleGuard allowedRoles={ADMIN_UP}><AdminComplianceReview /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminMailingQueue" element={<LayoutWrapper currentPageName="AdminMailingQueue"><RoleGuard allowedRoles={ADMIN_UP}><AdminMailingQueue /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminParties" element={<LayoutWrapper currentPageName="AdminParties"><RoleGuard allowedRoles={ADMIN_UP}><AdminParties /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminActivityLog" element={<LayoutWrapper currentPageName="AdminActivityLog"><RoleGuard allowedRoles={ADMIN_UP}><AdminActivityLog /></RoleGuard></LayoutWrapper>} />
      <Route path="/AdminReports" element={<LayoutWrapper currentPageName="AdminReports"><RoleGuard allowedRoles={ADMIN_UP}><AdminReports /></RoleGuard></LayoutWrapper>} />
      <Route path="/WorkflowQueue" element={<LayoutWrapper currentPageName="WorkflowQueue"><RoleGuard allowedRoles={AGENCY_ALL}><WorkflowQueue /></RoleGuard></LayoutWrapper>} />
      <Route path="/DashboardCollections" element={<LayoutWrapper currentPageName="DashboardCollections"><DashboardCollections /></LayoutWrapper>} />
      <Route path="/DashboardAccounting" element={<LayoutWrapper currentPageName="DashboardAccounting"><DashboardAccounting /></LayoutWrapper>} />
      <Route path="/DashboardLegal" element={<LayoutWrapper currentPageName="DashboardLegal"><DashboardLegal /></LayoutWrapper>} />
      <Route path="/AgencyAccounting" element={<LayoutWrapper currentPageName="AgencyAccounting"><RoleGuard allowedRoles={['master_admin','admin']}><AgencyAccounting /></RoleGuard></LayoutWrapper>} />
      <Route path="/ClientProfile" element={<LayoutWrapper currentPageName="ClientProfile"><ClientProfile /></LayoutWrapper>} />

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App