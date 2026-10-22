import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  IoHomeOutline, IoHome,
  IoRocketOutline, IoRocket,
  IoCalendarOutline, IoCalendar,
  IoDocumentTextOutline, IoDocumentText,
  IoPeopleOutline, IoPeople,
  IoConstructOutline, IoConstruct,
  IoColorPaletteOutline, IoColorPalette,
  IoGlobeOutline, IoGlobe,
  IoCafeOutline, IoCafe,
  IoPlayCircleOutline, IoPlayCircle,
  IoPersonOutline, IoPerson,
  IoSettingsOutline, IoSettings,
  IoFlame,
  IoSparkles
} from 'react-icons/io5';

const learnerNavItems = [
  {
    path: '/',
    label: 'Home',
    icon: IoHomeOutline,
    activeIcon: IoHome,
    accent: '#6366f1',
    accentLight: 'rgba(99, 102, 241, 0.12)',
    gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
  },
  {
    path: '/study-planner',
    label: 'Study Planner',
    icon: IoCalendarOutline,
    activeIcon: IoCalendar,
    accent: '#f59e0b',
    accentLight: 'rgba(245, 158, 11, 0.12)',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
  },
  {
    path: '/educoassist',
    label: 'EducoAssist',
    icon: IoRocketOutline,
    activeIcon: IoRocket,
    accent: '#06b6d4',
    accentLight: 'rgba(6, 182, 212, 0.12)',
    gradient: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
    badge: 'AI',
    badgeType: 'ai',
  },
  {
    path: '/notes',
    label: 'Notes Hub',
    icon: IoDocumentTextOutline,
    activeIcon: IoDocumentText,
    accent: '#10b981',
    accentLight: 'rgba(16, 185, 129, 0.12)',
    gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  },
  {
    path: '/study-room',
    label: 'Collab Room',
    icon: IoPeopleOutline,
    activeIcon: IoPeople,
    accent: '#ec4899',
    accentLight: 'rgba(236, 72, 153, 0.12)',
    gradient: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)',
    badge: 'LIVE',
    badgeType: 'live',
  },
  {
    path: '/tools',
    label: 'Productivity',
    icon: IoConstructOutline,
    activeIcon: IoConstruct,
    accent: '#3b82f6',
    accentLight: 'rgba(59, 130, 246, 0.12)',
    gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
  },
  {
    path: '/visual-labs',
    label: 'Visual Labs',
    icon: IoColorPaletteOutline,
    activeIcon: IoColorPalette,
    accent: '#8b5cf6',
    accentLight: 'rgba(139, 92, 246, 0.12)',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)',
    badge: '3D',
    badgeType: 'new',
  },
  {
    path: '/workspace',
    label: 'Workspace',
    icon: IoGlobeOutline,
    activeIcon: IoGlobe,
    accent: '#64748b',
    accentLight: 'rgba(100, 116, 139, 0.12)',
    gradient: 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
  },
  {
    path: '/break',
    label: 'Break Zone',
    icon: IoCafeOutline,
    activeIcon: IoCafe,
    accent: '#f97316',
    accentLight: 'rgba(249, 115, 22, 0.12)',
    gradient: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
  },
  {
    path: '/lectures',
    label: 'Lecture Zone',
    icon: IoPlayCircleOutline,
    activeIcon: IoPlayCircle,
    accent: '#ef4444',
    accentLight: 'rgba(239, 68, 68, 0.12)',
    gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
  },
];

const wellwisherNavItems = [
  {
    path: '/wellwisher',
    label: 'Dashboard',
    icon: IoHomeOutline,
    activeIcon: IoHome,
    accent: '#6366f1',
    accentLight: 'rgba(99, 102, 241, 0.12)',
    gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
  },
];

const accountNavItems = [
  {
    path: '/profile',
    label: 'Profile',
    icon: IoPersonOutline,
    activeIcon: IoPerson,
    accent: '#6366f1',
    accentLight: 'rgba(99, 102, 241, 0.12)',
    gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
  },
  {
    path: '/settings',
    label: 'Settings',
    icon: IoSettingsOutline,
    activeIcon: IoSettings,
    accent: '#64748b',
    accentLight: 'rgba(100, 116, 139, 0.12)',
    gradient: 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
  },
];

export default function Sidebar({ isOpen = true, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const navItems = user?.role === 'wellwisher' ? wellwisherNavItems : learnerNavItems;

  const userName = user?.name || user?.email?.split('@')[0] || 'Scholar';
  const userInitial = userName.charAt(0).toUpperCase();
  const isWellwisher = user?.role === 'wellwisher';

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      {/* Brand & Logo Header Card */}
      <div className="sidebar-brand-wrapper">
        <NavLink to="/" className="sidebar-brand-card" onClick={onClose} title="EducoLink — Home">
          <div className="sidebar-logo-glow" />
          <img
            src="/Educolink%20logo.png"
            alt="EducoLink Logo"
            className="sidebar-logo-img"
          />
          <div className="sidebar-brand-pill">
            <span className="brand-pulse-dot" />
            <span className="brand-pill-text">AI LEARNING OS</span>
            <IoSparkles className="brand-sparkle-icon" />
          </div>
        </NavLink>
      </div>

      {/* Main Scrollable Nav Zone */}
      <div className="sidebar-scroll-zone">
        {/* Productivity Quick Streak Widget */}
        <div className="sidebar-streak-card">
          <div className="streak-icon-wrap">
            <IoFlame className="streak-flame" />
          </div>
          <div className="streak-info">
            <div className="streak-title">Daily Study Sprint</div>
            <div className="streak-meta">5-Day Streak 🔥</div>
          </div>
          <div className="streak-tier-badge">LVL 1</div>
        </div>

        {/* Modules Section */}
        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span className="sidebar-section-title">Modules</span>
            <span className="sidebar-section-badge">{navItems.length}</span>
          </div>
          <nav className="sidebar-nav">
            {navItems.map((item) => {
              const { path, label, icon: Icon, activeIcon: ActiveIcon, accent, accentLight, gradient, badge, badgeType } = item;
              return (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/' || path === '/wellwisher'}
                  onClick={onClose}
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  style={{
                    '--item-accent': accent,
                    '--item-accent-light': accentLight,
                    '--item-gradient': gradient,
                  }}
                >
                  {({ isActive }) => (
                    <>
                      <span className="sidebar-active-indicator" />
                      <span className="sidebar-icon-squircle">
                        {isActive ? <ActiveIcon /> : <Icon />}
                      </span>
                      <span className="sidebar-link-label">{label}</span>
                      {badge && (
                        <span className={`sidebar-pill-badge ${badgeType}`}>
                          {badgeType === 'live' && <span className="live-pulse" />}
                          {badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Account Section */}
        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span className="sidebar-section-title">Account</span>
          </div>
          <nav className="sidebar-nav">
            {accountNavItems.map((item) => {
              const { path, label, icon: Icon, activeIcon: ActiveIcon, accent, accentLight, gradient } = item;
              return (
                <NavLink
                  key={path}
                  to={path}
                  onClick={onClose}
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  style={{
                    '--item-accent': accent,
                    '--item-accent-light': accentLight,
                    '--item-gradient': gradient,
                  }}
                >
                  {({ isActive }) => (
                    <>
                      <span className="sidebar-active-indicator" />
                      <span className="sidebar-icon-squircle">
                        {isActive ? <ActiveIcon /> : <Icon />}
                      </span>
                      <span className="sidebar-link-label">{label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* User Profile Footer Card */}
      <div className="sidebar-footer">
        <div
          className="sidebar-user-pod"
          onClick={() => {
            navigate('/profile');
            onClose?.();
          }}
          title="View Profile"
          role="button"
          tabIndex={0}
        >
          <div className="user-pod-avatar-wrap">
            <div className="user-pod-avatar">{userInitial}</div>
            <span className="user-online-beacon" />
          </div>
          <div className="user-pod-text">
            <span className="user-pod-name">{userName}</span>
            <span className="user-pod-role">
              {isWellwisher ? 'Wellwisher' : 'Scholar · Pro'}
            </span>
          </div>
          <button
            type="button"
            className="user-pod-settings-btn"
            onClick={(e) => {
              e.stopPropagation();
              navigate('/settings');
              onClose?.();
            }}
            title="Settings"
            aria-label="Settings"
          >
            <IoSettingsOutline />
          </button>
        </div>
      </div>
    </aside>
  );
}
