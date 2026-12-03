import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout';
import PremiumRoute from './components/PremiumRoute';
import PremiumAccess from './pages/PremiumAccess';
import Home from './pages/Home';
import EducoAssist from './pages/EducoAssist';
import AvatarChat from './pages/AvatarChat';

const AiTutorCompanion = lazy(() => import('./pages/AiTutorCompanion'));
import NotesHub from './pages/NotesHub';
import StudyRoom from './pages/StudyRoom';
import Whiteboard from './pages/Whiteboard';
import ProductivityTools from './pages/ProductivityTools';
import VisualLabs from './pages/VisualLabs';
import SmartWorkspace from './pages/SmartWorkspace';
import BreakZone from './pages/BreakZone';
import LectureZone from './pages/LectureZone';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import StudyPlanner from './pages/StudyPlanner';
import Login from './pages/Login';
import Register from './pages/Register';
import WellwisherDashboard from './pages/WellwisherDashboard';
import { useAuth } from './context/AuthContext';
import { IdleProvider } from './context/IdleContext';
import ServerWarmupSentinel from './components/common/ServerWarmupSentinel';
import GlobalFocusLock from './components/common/GlobalFocusLock';
import './App.css';
import './styles/layout.css';
import './styles/modern.css';
import './styles/home.css';
import './styles/modules.css';
import './styles/components.css';
import './styles/animations.css';
import './styles/decorations.css';
import './styles/login.css';
import './styles/workspace.css';
import './styles/breakzone.css';
import './styles/productivity.css';
import './styles/inactivity.css';
import './styles/premium.css';

function RoleHome() {
  const { user } = useAuth();
  if (user?.role === 'wellwisher') {
    return <Navigate to="/wellwisher" replace />;
  }
  return <Home />;
}

function App() {
  return (
    <IdleProvider>
      <ServerWarmupSentinel />
      <Router>
        <GlobalFocusLock />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/wellwisher/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/wellwisher/register" element={<Register />} />
          <Route
            path="*"
            element={
              <Layout>
                <Routes>
                  <Route path="/" element={<RoleHome />} />
                  <Route path="/wellwisher" element={<WellwisherDashboard />} />
                  <Route path="/premium" element={<PremiumAccess />} />
                  <Route path="/educoassist" element={<PremiumRoute><EducoAssist /></PremiumRoute>} />
                  <Route path="/educoassist/avatar" element={<PremiumRoute><AvatarChat /></PremiumRoute>} />
                  <Route
                    path="/educoassist/ai-tutor"
                    element={
                      <PremiumRoute>
                        <Suspense fallback={<div className="module-page"><div className="feature-card"><div className="feature-card-title">Loading AI Tutor Companion...</div></div></div>}>
                          <AiTutorCompanion />
                        </Suspense>
                      </PremiumRoute>
                    }
                  />
                  <Route path="/study-planner" element={<PremiumRoute><StudyPlanner /></PremiumRoute>} />
                  <Route path="/notes" element={<PremiumRoute><NotesHub /></PremiumRoute>} />
                  <Route path="/study-room" element={<PremiumRoute><StudyRoom /></PremiumRoute>} />
                  <Route path="/whiteboard" element={<PremiumRoute><Whiteboard /></PremiumRoute>} />
                  <Route path="/tools" element={<PremiumRoute><ProductivityTools /></PremiumRoute>} />
                  <Route path="/productivity" element={<PremiumRoute><ProductivityTools /></PremiumRoute>} />
                  <Route path="/visual-labs" element={<PremiumRoute><VisualLabs /></PremiumRoute>} />
                  <Route path="/workspace" element={<PremiumRoute><SmartWorkspace /></PremiumRoute>} />
                  <Route path="/break" element={<PremiumRoute><BreakZone /></PremiumRoute>} />
                  <Route path="/lectures" element={<PremiumRoute><LectureZone /></PremiumRoute>} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/settings" element={<Settings />} />
                </Routes>
              </Layout>
            }
          />
        </Routes>
      </Router>
    </IdleProvider>
  );
}

export default App;
