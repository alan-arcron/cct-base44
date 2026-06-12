/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import Accounting from './pages/Accounting';
import Collections from './pages/Collections';
import CollectionsQueue from './pages/CollectionsQueue';
import Compliance from './pages/Compliance';
import ComplianceReview from './pages/ComplianceReview';
import Dashboard from './pages/Dashboard';
import DocumentReviewQueue from './pages/DocumentReviewQueue';
import IntakeQueue from './pages/IntakeQueue';
import DashboardAdmin from './pages/DashboardAdmin.jsx';
import DashboardCRM from './pages/DashboardCRM.jsx';
import DashboardMasterAdmin from './pages/DashboardMasterAdmin.jsx';
import DashboardResearcher from './pages/DashboardResearcher.jsx';
import InternalAdmin from './pages/InternalAdmin';
import InternalDashboard from './pages/InternalDashboard.jsx';
import ResearchQueue from './pages/ResearchQueue.jsx';
import Legal from './pages/Legal';
import LegalQueue from './pages/LegalQueue';
import OrganizationUsers from './pages/OrganizationUsers';
import Parties from './pages/Parties';
import PartyDirectory from './pages/PartyDirectory';
import PartyProfile from './pages/PartyProfile';
import ProjectProcessing from './pages/ProjectProcessing';
import ProjectProfile from './pages/ProjectProfile';
import Projects from './pages/Projects';
import Settings from './pages/Settings';
import StateRightsLibrary from './pages/StateRightsLibrary';
import UserSettings from './pages/UserSettings';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Accounting": Accounting,
    "DashboardAdmin": DashboardAdmin,
    "DashboardCRM": DashboardCRM,
    "DashboardMasterAdmin": DashboardMasterAdmin,
    "DashboardResearcher": DashboardResearcher,
    "Collections": Collections,
    "CollectionsQueue": CollectionsQueue,
    "Compliance": Compliance,
    "ComplianceReview": ComplianceReview,
    "Dashboard": Dashboard,
    "DocumentReviewQueue": DocumentReviewQueue,
    "IntakeQueue": IntakeQueue,
    "InternalAdmin": InternalAdmin,
    "InternalDashboard": InternalDashboard,
    "ResearchQueue": ResearchQueue,
    "Legal": Legal,
    "LegalQueue": LegalQueue,
    "OrganizationUsers": OrganizationUsers,
    "Parties": Parties,
    "PartyDirectory": PartyDirectory,
    "PartyProfile": PartyProfile,
    "ProjectProcessing": ProjectProcessing,
    "ProjectProfile": ProjectProfile,
    "Projects": Projects,
    "Settings": Settings,
    "StateRightsLibrary": StateRightsLibrary,
    "UserSettings": UserSettings,
}

export const pagesConfig = {
    mainPage: "Accounting",
    Pages: PAGES,
    Layout: __Layout,
};