import { Routes } from '@angular/router';

export const statementsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./statement-list').then((m) => m.StatementList),
  },
];
