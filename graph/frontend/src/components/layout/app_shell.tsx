import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api, error_message } from '../../api/client';
import type { MapArea } from '../../api/types';
import { use_auth } from '../../state/auth';
import { use_meta } from '../../state/meta';
import { use_theme } from '../../state/theme';
import { use_toast } from '../../state/toast';
import { BrandMark } from '../ui/brand_mark';
import { Button, IconButton } from '../ui/button';
import { Icon, type IconName } from '../ui/icon';
import { Popover } from '../ui/popover';
import { Row } from '../ui/row';
import { PickButton } from '../ui/pick_button';

interface NavItem {
  to: string;
  label: string;
  short?: string;
  icon: IconName;
  end?: boolean;
  badge?: number;
}

function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="nav_badge" aria-label={`${count} open alerts`}>
      {count > 9 ? '9+' : count}
    </span>
  );
}

export function AppShell() {
  const { user, logout } = use_auth();
  const { theme, toggle } = use_theme();
  const { meta, disease_id, set_disease_id, reload } = use_meta();
  const [areas, set_areas] = useState<MapArea[]>([]);
  const toast = use_toast();
  const navigate = useNavigate();
  const [open_alerts, set_open_alerts] = useState(0);
  const [menu_anchor, set_menu_anchor] = useState<HTMLButtonElement | null>(null);
  const [menu_open, set_menu_open] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      api
        .get<{ items: unknown[] }>('/alerts', { open: 'true' })
        .then((response) => active && set_open_alerts(response.items.length))
        .catch(() => undefined);
    load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener('alerts_changed', load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('alerts_changed', load);
    };
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    api
      .get<{ items: MapArea[] }>('/map/areas')
      .then((response) => set_areas(response.items))
      .catch(() => undefined);
  }, [user, meta?.area?.id]);

  const change_area = async (value: string) => {
    try {
      await api.patch(`/admin/map/areas/${value}/activate`, {});
      reload();
    } catch (error) {
      toast.error(error_message(error));
    }
  };

  const items: NavItem[] = [
    { to: '/', label: 'Dashboard', short: 'Home', icon: 'dashboard', end: true },
    { to: '/registry', label: 'Registry', short: 'People', icon: 'users' },
    { to: '/cases', label: 'Cases', icon: 'clipboard' },
    { to: '/tracing', label: 'Tracing', short: 'Trace', icon: 'graph' },
    { to: '/followup', label: 'Follow Up', short: 'Follow', icon: 'bell', badge: open_alerts },
  ];
  if (user?.role === 'admin') items.push({ to: '/admin', label: 'Admin', icon: 'shield' });

  const sign_out = async () => {
    try {
      await logout();
      navigate('/login');
    } catch {
      toast.error('Could Not Sign Out. Try Again.');
    }
  };

  return (
    <div className="shell">
      <header className="top_bar">
        <NavLink to="/" className="brand" aria-label="TraceNet Home">
          <BrandMark />
          <span>TraceNet</span>
        </NavLink>
        <Row as="nav" justify="around" className="top_nav" aria-label="Main">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="top_link">
              <span className="nav_label">
                <span className="nav_text">{item.label}</span>
                <Icon name={item.icon} className="nav_icon" />
                <Badge count={item.badge} />
              </span>
            </NavLink>
          ))}
        </Row>
        <div className="top_actions">
          {areas.length > 0 && meta?.area ? (
            <span className="area_pick">
              <PickButton label="Map Area" icon="map" value={String(meta.area.id)} options={areas.map((item) => ({ value: String(item.id), label: item.name }))} on_change={change_area} />
            </span>
          ) : null}
          {meta && meta.diseases.length > 0 && disease_id ? (
            <PickButton label="Disease" icon="pulse" value={String(disease_id)} options={meta.diseases.map((item) => ({ value: String(item.id), label: item.name }))} on_change={(value) => set_disease_id(Number(value))} />
          ) : null}
          <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'} onClick={toggle} />
          {user ? (
            <>
              <span className="user_name" title={`${user.email} (${user.role})`}>
                {user.name}
              </span>
              <IconButton ref={set_menu_anchor} icon="chevron_down" label="Account Menu" aria-haspopup="dialog" aria-expanded={menu_open} onClick={() => set_menu_open(!menu_open)} />
              <Popover open={menu_open} anchor={menu_anchor} on_close={() => set_menu_open(false)} label="Account">
                <div className="account_menu">
                  <div className="account_info">
                    <span className="account_avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
                    <span className="account_text">
                      <strong title={user.name}>{user.name}</strong>
                      <span className="muted" title={user.email}>{user.email}</span>
                      <span className="muted">{user.role.charAt(0).toUpperCase() + user.role.slice(1)}</span>
                    </span>
                  </div>
                  <Row justify="between" className="account_actions">
                    <Button icon="home" data-autofocus onClick={() => { set_menu_open(false); navigate('/'); }}>Home</Button>
                    <Button icon="user" onClick={() => { set_menu_open(false); navigate('/profile'); }}>Profile</Button>
                    <Button icon="logout" onClick={() => { set_menu_open(false); void sign_out(); }}>Logout</Button>
                  </Row>
                </div>
              </Popover>
            </>
          ) : null}
        </div>
      </header>
      <main className="shell_main" id="main">
        <Outlet />
      </main>
      <Row as="nav" justify="around" className="bottom_nav" aria-label="Main">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="bottom_link">
            <span className="nav_label">
              <span className="nav_text">{item.short ?? item.label}</span>
              <Icon name={item.icon} className="nav_icon" />
              <Badge count={item.badge} />
            </span>
          </NavLink>
        ))}
      </Row>
    </div>
  );
}
