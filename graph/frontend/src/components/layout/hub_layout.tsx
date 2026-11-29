import { NavLink, Outlet } from 'react-router-dom';
import { Icon, type IconName } from '../ui/icon';
import { Row } from '../ui/row';

export function HubLayout({ title, tabs }: { title: string; tabs: { to: string; label: string; icon: IconName }[] }) {
  return (
    <div className="page">
      <div className="page_head">
        <h1>{title}</h1>
      </div>
      <Row as="nav" justify="around" className="tabs hub_tabs" aria-label={`${title} Sections`}>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} title={tab.label}>
            <span className="nav_label">
              <span className="nav_text">{tab.label}</span>
              <Icon name={tab.icon} className="nav_icon" />
            </span>
          </NavLink>
        ))}
      </Row>
      <div className="hub_body">
        <Outlet />
      </div>
    </div>
  );
}
