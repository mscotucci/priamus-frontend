import type { CurrentUser } from '../auth/auth-api';
import type { IconName } from '../../shared/components/icon/icon';

type Role = CurrentUser['role'];

export interface NavItem {
  labelKey: string;
  icon: IconName;
  path: string;
  roles: Role[];
}

export interface NavGroup {
  labelKey: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    labelKey: 'shell.nav.operations',
    items: [
      {
        labelKey: 'shell.nav.trips',
        icon: 'route',
        path: '/trips',
        roles: ['BackOffice', 'Admin'],
      },
      {
        labelKey: 'shell.nav.statements',
        icon: 'file',
        path: '/statements',
        roles: ['BackOffice', 'Admin'],
      },
    ],
  },
  {
    labelKey: 'shell.nav.registry',
    items: [
      {
        labelKey: 'shell.nav.customers',
        icon: 'building',
        path: '/customers',
        roles: ['BackOffice', 'Admin'],
      },
      {
        labelKey: 'shell.nav.drivers',
        icon: 'users',
        path: '/drivers',
        roles: ['BackOffice', 'Admin'],
      },
      {
        labelKey: 'shell.nav.vehicles',
        icon: 'truck',
        path: '/vehicles',
        roles: ['BackOffice', 'Admin'],
      },
      {
        labelKey: 'shell.nav.locations',
        icon: 'pin',
        path: '/locations',
        roles: ['BackOffice', 'Admin'],
      },
    ],
  },
  {
    labelKey: 'shell.nav.system',
    items: [
      { labelKey: 'shell.nav.users', icon: 'user', path: '/users', roles: ['Admin'] },
      { labelKey: 'shell.nav.settings', icon: 'settings', path: '/settings', roles: ['Admin'] },
    ],
  },
];

export function navFor(role: Role): NavGroup[] {
  return NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);
}
