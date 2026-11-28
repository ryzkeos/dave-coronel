import { NavLink, Outlet } from 'react-router-dom';
import { Row } from '../ui/row';

export function HubLayout({ title, tabs }: { title: string; tabs: { to: string; label: string }[] }) {
  return (
    <div className="page">
      <div className="page_head">
        <h1>{title}</h1>
      </div>
      <Row as="nav" justify="around" className="tabs hub_tabs" aria-label={`${title} Sections`}>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to}>
            {tab.label}
          </NavLink>
        ))}
      </Row>
      <div className="hub_body">
        <Outlet />
      </div>
    </div>
  );
}
